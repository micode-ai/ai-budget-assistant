import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, ScrollView, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { SUPPORTED_CURRENCIES } from '@budget/shared-utils';
import type { Loan, LoanRateType } from '@budget/shared-types';
import { useStyles, useTheme } from '@/theme';
import { useAuthStore } from '@/stores/authStore';
import { useLoanStore } from '@/stores/loanStore';
import { DatePicker } from '@/components/DatePicker';
import { Button } from '@/components/shared/Button';
import { showAlert } from '@/utils/alert';
import { parseLoanNumber } from '@/features/loans/amortization';
import { fromDateInputValue, toDateInputValue } from '@/utils/dateInput';
import { loanDate } from '@/features/loans/loanText';
import { LoanChips } from './LoanChips';
import { createLoanStyles } from './loanStyles';

const RATE_TYPES: readonly LoanRateType[] = ['fixed', 'variable'];
const CURRENCY_CODES = SUPPORTED_CURRENCIES.map((c) => c.code as string);

/** Add and edit form. `loan` present means edit. */
export function LoanForm({ loan }: { loan?: Loan }) {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createLoanStyles);
  const userCurrency = useAuthStore((s) => s.user?.currencyCode || 'USD');
  const { createLoan, updateLoan } = useLoanStore();

  const [name, setName] = useState(loan?.name ?? '');
  const [principal, setPrincipal] = useState(loan ? String(loan.principal) : '');
  const [currencyCode, setCurrencyCode] = useState<string>(loan?.currencyCode ?? userCurrency);
  const [rate, setRate] = useState(loan ? String(loan.annualRate) : '');
  const [term, setTerm] = useState(loan ? String(loan.termMonths) : '');
  const [startDate, setStartDate] = useState(loan?.startDate ?? toDateInputValue(new Date()));
  const [paymentDay, setPaymentDay] = useState(String(loan?.paymentDay ?? new Date().getDate()));
  const [rateType, setRateType] = useState<LoanRateType>(loan?.rateType ?? 'fixed');
  const [matchText, setMatchText] = useState(loan?.matchText ?? '');
  const [showPicker, setShowPicker] = useState(false);
  const [saving, setSaving] = useState(false);

  const save = async () => {
    const amount = parseLoanNumber(principal);
    const annualRate = parseLoanNumber(rate, 3);
    const termMonths = Number(term);
    const day = Number(paymentDay);
    const invalid = !name.trim()
      ? 'loans.errorName'
      : !(amount > 0)
        ? 'loans.errorPrincipal'
        : !(annualRate >= 0 && annualRate <= 100)
          ? 'loans.errorRate'
          : !(Number.isInteger(termMonths) && termMonths >= 1 && termMonths <= 600)
            ? 'loans.errorTerm'
            : !(Number.isInteger(day) && day >= 1 && day <= 31)
              ? 'loans.errorDay'
              : loan?.rateChanges?.some((c) => c.date < startDate)
                ? 'loans.errorRateDate'
                : null;
    if (invalid) {
      showAlert(t('common.error'), t(invalid));
      return;
    }

    const dto = {
      name: name.trim(),
      principal: amount,
      currencyCode,
      annualRate,
      termMonths,
      startDate,
      paymentDay: day,
      rateType,
      matchText: matchText.trim() || null,
    };
    setSaving(true);
    try {
      if (loan) await updateLoan(loan.id, dto);
      else await createLoan(dto);
      router.back();
    } catch (e) {
      showAlert(t('common.error'), e instanceof Error ? e.message : t('errors.unknown'));
    } finally {
      setSaving(false);
    }
  };

  const field = (label: string, value: string, onChange: (v: string) => void, numeric?: boolean) => (
    <View style={{ gap: theme.spacing[2] }}>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChange}
        keyboardType={numeric ? 'decimal-pad' : 'default'}
        accessibilityLabel={label}
      />
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {field(t('loans.fieldName'), name, setName)}
        {field(t('loans.fieldPrincipal'), principal, setPrincipal, true)}
        <Text style={styles.label}>{t('loans.fieldCurrency')}</Text>
        <LoanChips options={CURRENCY_CODES} value={currencyCode} label={(c) => c} onChange={setCurrencyCode} />
        {field(t('loans.fieldRate'), rate, setRate, true)}
        {!!loan?.rateChanges?.length && <Text style={styles.caption}>{t('loans.startRateHint')}</Text>}
        <LoanChips options={RATE_TYPES} value={rateType} label={(r) => t(`loans.rate.${r}`)} onChange={setRateType} />
        {field(t('loans.fieldTerm'), term, setTerm, true)}

        <Text style={styles.label}>{t('loans.fieldStartDate')}</Text>
        <TouchableOpacity style={styles.input} onPress={() => setShowPicker(true)} accessibilityRole="button">
          <Text style={styles.name}>{loanDate(startDate)}</Text>
        </TouchableOpacity>
        {showPicker && (
          <DatePicker
            value={fromDateInputValue(startDate, new Date()) ?? new Date()}
            onChange={(selected) => {
              setShowPicker(Platform.OS === 'ios');
              if (selected) setStartDate(toDateInputValue(selected));
            }}
          />
        )}

        {field(t('loans.fieldPaymentDay'), paymentDay, setPaymentDay, true)}
        {field(t('loans.fieldMatchText'), matchText, setMatchText)}
        <Text style={styles.caption}>{t('loans.matchHint')}</Text>

        <Button label={t('common.save')} icon="checkmark" onPress={save} loading={saving} />
      </ScrollView>
    </SafeAreaView>
  );
}
