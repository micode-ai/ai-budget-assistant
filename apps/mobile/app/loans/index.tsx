import React from 'react';
import { View, Text, TouchableOpacity, ScrollView } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { useStyles } from '@/theme';
import { useAccountStore } from '@/stores/accountStore';
import { Button } from '@/components/shared/Button';
import { EmptyState } from '@/components/shared/EmptyState';
import { LoadGate } from '@/components/loans/LoadGate';
import { createLoanStyles } from '@/components/loans/loanStyles';
import { loanStatus } from '@/features/loans/amortization';
import { loanDate, loanDuration, loanMoney } from '@/features/loans/loanText';
import { useLoans } from '@/features/loans/useLoans';
import { toDateInputValue } from '@/utils/dateInput';

export default function LoansScreen() {
  const { t } = useTranslation();
  const styles = useStyles(createLoanStyles);
  const canEdit = useAccountStore((s) => s.canEdit());
  const { loans, loaded, failed, reload } = useLoans();
  const today = toDateInputValue(new Date());
  const add = () => router.push('/loans/new' as any);

  if (!loaded) return <LoadGate failed={failed} onRetry={reload} />;

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        {loans.length === 0 ? (
          <EmptyState
            icon="home-outline"
            title={t('loans.emptyTitle')}
            body={t('loans.emptyBody')}
            action={canEdit ? { label: t('loans.add'), onPress: add } : undefined}
            style={styles.center}
          />
        ) : (
          <>
            {loans.map((loan) => {
              const status = loanStatus(loan, today);
              return (
                <TouchableOpacity
                  key={loan.id}
                  style={styles.card}
                  onPress={() => router.push(`/loans/${loan.id}` as any)}
                  accessibilityRole="button"
                >
                  <View style={styles.row}>
                    <Text style={styles.name}>{loan.name}</Text>
                    <Text style={styles.value}>{loanMoney(status.remaining, loan.currencyCode)}</Text>
                  </View>
                  <View style={styles.track}>
                    <View style={[styles.fill, { width: `${status.percentRepaid}%` }]} />
                  </View>
                  <Text style={styles.caption}>{t('loans.repaid', { percent: status.percentRepaid })}</Text>
                  <Text style={styles.caption}>
                    {status.monthsLeft > 0 && status.payoffDate
                      ? t('loans.leftUntil', { duration: loanDuration(status.monthsLeft, t), date: loanDate(status.payoffDate) })
                      : t('loans.paidOff')}
                  </Text>
                </TouchableOpacity>
              );
            })}
            {canEdit && <Button label={t('loans.add')} icon="add" onPress={add} />}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}
