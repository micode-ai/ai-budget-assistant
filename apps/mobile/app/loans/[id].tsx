import React, { useMemo } from 'react';
import { View, Text, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useStyles } from '@/theme';
import { useAccountStore } from '@/stores/accountStore';
import { useLoanStore } from '@/stores/loanStore';
import { Button } from '@/components/shared/Button';
import { EmptyState } from '@/components/shared/EmptyState';
import { LoadGate } from '@/components/loans/LoadGate';
import { OverpaymentCard } from '@/components/loans/OverpaymentCard';
import { RateChangeCard } from '@/components/loans/RateChangeCard';
import { RecordedOverpaymentsCard } from '@/components/loans/RecordedOverpaymentsCard';
import { ScheduleTable } from '@/components/loans/ScheduleTable';
import { TrueUpCard } from '@/components/loans/TrueUpCard';
import { createLoanStyles } from '@/components/loans/loanStyles';
import { buildSchedule, loanStatus, matchedInstalments } from '@/features/loans/amortization';
import { loanDate, loanDuration, loanMoney, loanRate } from '@/features/loans/loanText';
import { useLoans } from '@/features/loans/useLoans';
import { showAlert } from '@/utils/alert';
import { toDateInputValue } from '@/utils/dateInput';

export default function LoanDetailScreen() {
  const { t } = useTranslation();
  const styles = useStyles(createLoanStyles);
  const { id } = useLocalSearchParams<{ id: string }>();
  const canEdit = useAccountStore((s) => s.canEdit());
  const deleteLoan = useLoanStore((s) => s.deleteLoan);
  const { loans, loaded, failed, reload } = useLoans();
  const loan = loans.find((l) => l.id === id);
  const today = toDateInputValue(new Date());
  const rows = useMemo(() => (loan ? buildSchedule(loan) : []), [loan]);
  const matched = useMemo(() => matchedInstalments(rows, loan?.payments ?? []), [rows, loan]);

  if (!loaded) return <LoadGate failed={failed} onRetry={reload} />;
  if (!loan) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <EmptyState icon="home-outline" title={t('loans.notFound')} style={styles.center} />
      </SafeAreaView>
    );
  }

  const status = loanStatus(loan, today);
  // The rate of the coming instalment; a change dated ahead does not count yet.
  const currentRate = (status.next ?? rows[rows.length - 1])?.annualRate ?? loan.annualRate;
  const money = (amount: number) => loanMoney(amount, loan.currencyCode);
  const line = (label: string, value: string) => (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>
  );

  const confirmDelete = () =>
    showAlert(t('loans.deleteTitle'), t('loans.deleteMessage', { name: loan.name }), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.delete'),
        style: 'destructive',
        onPress: () =>
          deleteLoan(loan.id)
            .then(() => router.back())
            .catch(() => showAlert(t('common.error'), t('errors.unknown'))),
      },
    ]);

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <Stack.Screen options={{ title: loan.name }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <Text style={styles.caption}>{t('loans.remaining')}</Text>
          <Text style={styles.total}>{money(status.remaining)}</Text>
          <View style={styles.track}>
            <View style={[styles.fill, { width: `${status.percentRepaid}%` }]} />
          </View>
          <Text style={styles.caption}>{t('loans.repaid', { percent: status.percentRepaid })}</Text>
          {line(t('loans.currentRate'), `${loanRate(currentRate)}%`)}
          {line(t('loans.interestPaid'), money(status.interestPaid))}
          {status.next && line(t('loans.nextPayment'), `${money(status.next.payment)} · ${loanDate(status.next.date)}`)}
          {status.payoffDate && line(t('loans.payoffDate'), loanDate(status.payoffDate))}
          {status.monthsLeft > 0 && line(t('loans.timeLeft'), loanDuration(status.monthsLeft, t))}
          {!!loan.matchText && line(t('loans.matchedCount'), `${rows.filter((r) => r.date <= today && matched.has(r.index)).length} / ${status.paidCount}`)}
          <Text style={styles.caption}>{t('loans.estimateNote')}</Text>
        </View>

        {status.next && <OverpaymentCard loan={loan} instalment={status.next.payment} today={today} />}
        {(canEdit || !!loan.overpayments?.length) && <RecordedOverpaymentsCard loan={loan} today={today} canEdit={canEdit} />}
        {(canEdit || !!loan.rateChanges?.length) && <RateChangeCard loan={loan} today={today} canEdit={canEdit} />}
        {canEdit && <TrueUpCard loan={loan} today={today} />}
        <ScheduleTable rows={rows} matched={matched} currencyCode={loan.currencyCode} today={today} />

        {canEdit && (
          <>
            <Button label={t('loans.editTitle')} icon="create-outline" variant="secondary" onPress={() => router.push(`/loans/new?id=${loan.id}` as any)} />
            <Button label={t('common.delete')} icon="trash-outline" variant="danger" onPress={confirmDelete} />
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
