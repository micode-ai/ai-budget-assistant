import React, { useCallback, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { formatCurrency } from '@budget/shared-utils';
import type { InsuranceSummary } from '@budget/shared-types';
import { useStyles, useTheme, type Theme } from '@/theme';
import { api } from '@/services/api';
import { getIntlLocale } from '@/i18n';
import { formatPlanDay } from '@/features/plan/planSummaries';
import { sortPolicies, yearlyPremium } from '@/features/subscriptions/insurancePolicies';
import { useUserSubscriptionStore } from '@/stores/userSubscriptionStore';
import { useAccountStore } from '@/stores/accountStore';
import { Button } from '@/components/shared/Button';
import { EmptyState } from '@/components/shared/EmptyState';

export default function InsuranceScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const accountId = useAccountStore((s) => s.currentAccountId);
  const canEdit = useAccountStore((s) => s.canEdit());
  const { subscriptions, loadedAccountId, errorAccountId, loadSubscriptions } = useUserSubscriptionStore();
  // Keyed by account, so a figure is never shown for another account's policies.
  const [summary, setSummary] = useState<{ accountId: string | null; data: InsuranceSummary } | null>(null);

  const load = useCallback(() => {
    loadSubscriptions();
    api
      .getInsuranceSummary()
      .then((data) => setSummary({ accountId, data }))
      // The list still shows without the total; a stale total is dropped, not kept.
      .catch(() => setSummary(null));
  }, [accountId, loadSubscriptions]);

  useFocusEffect(load);

  const add = () => router.push({ pathname: '/subscriptions/new', params: { policy: '1' } } as any);
  const loaded = loadedAccountId === accountId;
  const policies = loaded ? sortPolicies(subscriptions) : [];
  const totals = summary && summary.accountId === accountId ? summary.data : null;
  const locale = getIntlLocale();

  if (!loaded) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <View style={styles.center}>
          {errorAccountId === accountId ? (
            <EmptyState
              icon="cloud-offline-outline"
              title={t('insurance.loadFailed')}
              action={{ label: t('common.retry'), onPress: load }}
            />
          ) : (
            <ActivityIndicator size="large" color={theme.colors.primary} />
          )}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.content}>
        {policies.length === 0 ? (
          <EmptyState
            icon="umbrella-outline"
            title={t('insurance.emptyTitle')}
            body={t('insurance.emptyBody')}
            action={canEdit ? { label: t('insurance.add'), onPress: add } : undefined}
            style={styles.center}
          />
        ) : (
          <>
            {totals && totals.policyCount > 0 && (
              <View style={styles.card}>
                <Text style={styles.caption}>{t('insurance.yearlyTotal')}</Text>
                <Text style={styles.total}>{formatCurrency(totals.yearlyTotal, totals.currencyCode as any)}</Text>
                {totals.incomeShare !== null && (
                  <Text style={styles.caption}>{t('insurance.share', { percent: totals.incomeShare })}</Text>
                )}
                {totals.excludedCount > 0 ? (
                  <Text style={styles.caption}>{t('insurance.notCounted', { count: totals.excludedCount })}</Text>
                ) : totals.fxApproximate ? (
                  <Text style={styles.caption}>{t('insurance.fxNote')}</Text>
                ) : null}
              </View>
            )}

            {policies.map((p) => (
              <TouchableOpacity
                key={p.id}
                style={[styles.card, styles.row, !p.isActive && styles.inactive]}
                onPress={() => router.push(`/subscriptions/${p.id}` as any)}
                accessibilityRole="button"
              >
                <View style={styles.rowInfo}>
                  <Text style={styles.name}>{p.name}</Text>
                  <Text style={styles.caption}>
                    {t(`insurance.types.${p.policyType}`)}
                    {p.policyNumber ? ` · ${p.policyNumber}` : ''}
                  </Text>
                  <Text style={styles.caption}>
                    {!p.isActive
                      ? t('subscriptionManager.inactive')
                      : p.renewalDate
                        ? t('insurance.renewsOn', { date: formatPlanDay(p.renewalDate, locale) })
                        : t('insurance.noRenewal')}
                  </Text>
                </View>
                <View style={styles.rowAmount}>
                  <Text style={styles.name}>{formatCurrency(p.amount, p.currencyCode as any)}</Text>
                  <Text style={styles.caption}>{t(`subscriptionManager.cycle.${p.billingCycle}`)}</Text>
                  {p.billingCycle !== 'yearly' && (
                    <Text style={styles.caption}>
                      {t('insurance.perYear', { amount: formatCurrency(yearlyPremium(p), p.currencyCode as any) })}
                    </Text>
                  )}
                </View>
              </TouchableOpacity>
            ))}

            {canEdit && <Button label={t('insurance.add')} icon="add" onPress={add} />}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const createStyles = (theme: Theme) => ({
  container: { flex: 1, backgroundColor: theme.colors.background },
  center: { flex: 1, justifyContent: 'center' as const, alignItems: 'center' as const, padding: theme.spacing[6] },
  content: {
    flexGrow: 1,
    padding: theme.spacing[4],
    paddingBottom: theme.spacing[10],
    gap: theme.spacing[3],
    width: '100%' as const,
    maxWidth: 720,
    alignSelf: 'center' as const,
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    padding: theme.spacing[4],
    gap: theme.spacing[1],
  },
  row: { flexDirection: 'row' as const, gap: theme.spacing[3] },
  rowInfo: { flex: 1, gap: theme.spacing[0.5] },
  rowAmount: { alignItems: 'flex-end' as const, gap: theme.spacing[0.5] },
  inactive: { opacity: 0.65 },
  total: { ...theme.textStyles.h1, color: theme.colors.textPrimary },
  name: { ...theme.textStyles.bodyMedium, color: theme.colors.textPrimary },
  caption: { ...theme.textStyles.caption, color: theme.colors.textTertiary },
});
