import React, { useCallback, useEffect, useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
} from 'react-native';
import { showAlert } from '@/utils/alert';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useTranslation } from 'react-i18next';
import { useTheme, useStyles, type Theme } from '@/theme';
import { useUserSubscriptionStore } from '@/stores/userSubscriptionStore';
import { useAuthStore } from '@/stores/authStore';
import { useAccountStore } from '@/stores/accountStore';
import { formatCurrency } from '@budget/shared-utils';
import type { UserSubscription } from '@budget/shared-types';
import { SubscriptionCalendarView } from '@/components/subscriptions/SubscriptionCalendarView';
import { fontFamilies } from '@/theme/typography';
import { LoadGate } from '@/components/shared/LoadGate';
import { accountListStatus } from '@/features/loading/loadStatus';
import { InsuranceLink } from '@/components/subscriptions/InsuranceLink';
import { OverlapCard } from '@/components/subscriptions/OverlapCard';
import { findOverlapGroups } from '@/features/subscriptions/overlapGroups';
import { buildCancelTarget } from '@/features/subscriptions/cancelGuides';
import { useOverlapDismissalStore } from '@/stores/overlapDismissalStore';
import { useAnnualHintStore, annualHintKey } from '@/stores/annualHintStore';
import { totalAnnualSaving } from '@/features/subscriptions/annualComparison';
import { computeCancelledSavings } from '@/features/subscriptions/cancelledSavings';
import { Linking } from 'react-native';

const CYCLE_ICONS: Record<string, keyof typeof Ionicons.glyphMap> = {
  monthly: 'calendar-outline',
  yearly: 'calendar',
  quarterly: 'calendar-clear-outline',
  weekly: 'today-outline',
};

type ViewMode = 'list' | 'calendar';

export default function SubscriptionsScreen() {
  const { t } = useTranslation();
  const theme = useTheme();
  const styles = useStyles(createStyles);

  const { subscriptions, loadedAccountId, errorAccountId, loadSubscriptions, deleteSubscription, getTotalMonthlyEquivalent } =
    useUserSubscriptionStore();
  const userCurrency = useAuthStore((s) => s.user?.currencyCode || 'USD');
  const currentAccountId = useAccountStore((s) => s.currentAccountId);
  const canEdit = useAccountStore((s) => s.canEdit());

  const dismissedOverlaps = useOverlapDismissalStore((s) => s.dismissed);
  const dismissOverlap = useOverlapDismissalStore((s) => s.dismiss);
  const annualPrices = useAnnualHintStore((s) => s.prices);
  const openCancel = useCallback(
    (sub: UserSubscription) => {
      Linking.openURL(buildCancelTarget(sub.name).url).catch(() =>
        showAlert(t('common.error'), t('subscriptionManager.cancelOpenFailed')),
      );
    },
    [t],
  );
  const [refreshing, setRefreshing] = useState(false);
  const [viewMode, setViewMode] = useState<ViewMode>('list');

  // Calendar navigation state
  const now = new Date();
  const [calendarMonth, setCalendarMonth] = useState(now.getMonth() + 1);
  const [calendarYear, setCalendarYear] = useState(now.getFullYear());
  const isCurrentCalendarPeriod =
    calendarMonth === now.getMonth() + 1 && calendarYear === now.getFullYear();

  const goToPrevMonth = useCallback(() => {
    if (calendarMonth === 1) {
      setCalendarMonth(12);
      setCalendarYear((y) => y - 1);
    } else {
      setCalendarMonth((m) => m - 1);
    }
  }, [calendarMonth]);

  const goToNextMonth = useCallback(() => {
    if (isCurrentCalendarPeriod) return;
    if (calendarMonth === 12) {
      setCalendarMonth(1);
      setCalendarYear((y) => y + 1);
    } else {
      setCalendarMonth((m) => m + 1);
    }
  }, [calendarMonth, isCurrentCalendarPeriod]);

  useEffect(() => {
    loadSubscriptions();
  }, [currentAccountId, loadSubscriptions]);

  useFocusEffect(
    useCallback(() => {
      loadSubscriptions();
    }, [loadSubscriptions]),
  );

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      await loadSubscriptions();
    } finally {
      setRefreshing(false);
    }
  }, [loadSubscriptions]);

  const handleDelete = useCallback(
    (sub: UserSubscription) => {
      showAlert(
        t('subscriptionManager.deleteTitle'),
        t(sub.policyType ? 'policyRecord.deleteMessage' : 'subscriptionManager.deleteMessage', { name: sub.name }),
        [
          { text: t('common.cancel'), style: 'cancel' },
          {
            text: t('common.delete'),
            style: 'destructive',
            onPress: () => deleteSubscription(sub.id).catch(() => showAlert(t('common.error'), t('errors.unknown'))),
          },
        ],
      );
    },
    [deleteSubscription, t],
  );

  const getRenewalLabel = (days: number): string => {
    if (days < 0) return t('subscriptionManager.renewalOverdue');
    if (days === 0) return t('subscriptionManager.renewalToday');
    if (days === 1) return t('subscriptionManager.renewalTomorrow');
    return t('subscriptionManager.renewalInDays', { count: days });
  };

  const getRenewalColor = (days: number) => {
    if (days <= 0) return theme.colors.danger;
    if (days <= 3) return theme.colors.warning;
    return theme.colors.textTertiary;
  };

  const renderSubscriptionCard = (item: UserSubscription) => {
    const cycleIcon = CYCLE_ICONS[item.billingCycle] || 'calendar-outline';
    const cycleLabel = t(`subscriptionManager.cycle.${item.billingCycle}`);
    const renewalDays = item.daysUntilRenewal;
    const renewalColor = getRenewalColor(renewalDays);

    return (
      <TouchableOpacity
        key={item.id}
        style={[styles.card, !item.isActive && styles.cardInactive]}
        activeOpacity={0.7}
        onPress={() => router.push(`/subscriptions/${item.id}` as any)}
      >
        <View style={styles.cardHeader}>
          <View style={[styles.iconContainer, { backgroundColor: item.isActive ? theme.colors.primaryLight : theme.colors.background }]}>
            <Ionicons
              name={cycleIcon}
              size={22}
              color={item.isActive ? theme.colors.primary : theme.colors.textTertiary}
            />
          </View>
          <View style={styles.cardInfo}>
            {/* Name with amount, cycle with renewal: the long renewal text must not take width from the name. */}
            <View style={styles.cardLine}>
              <Text style={[styles.subName, !item.isActive && styles.textInactive]}>{item.name}</Text>
              <Text style={[styles.amount, !item.isActive && styles.textInactive]}>
                {formatCurrency(item.amount, item.currencyCode as any)}
              </Text>
            </View>
            <View style={[styles.cardLine, styles.cardLineWrap]}>
              <Text style={styles.cycleLabel}>{cycleLabel}</Text>
              {item.isActive ? (
                <Text style={[styles.renewalLabel, { color: renewalColor }]}>
                  {getRenewalLabel(renewalDays)}
                </Text>
              ) : (
                <Text style={styles.inactiveLabel}>{t('subscriptionManager.inactive')}</Text>
              )}
            </View>
          </View>
          {canEdit && (
            <TouchableOpacity
              style={styles.deleteBtn}
              hitSlop={8}
              onPress={() => handleDelete(item)}
            >
              <Ionicons name="trash-outline" size={18} color={theme.colors.danger} />
            </TouchableOpacity>
          )}
        </View>
      </TouchableOpacity>
    );
  };

  const activeSubscriptions = subscriptions.filter((s) => s.isActive);
  const inactiveSubscriptions = subscriptions.filter((s) => !s.isActive);
  const monthlyTotal = getTotalMonthlyEquivalent();

  const overlapGroups = findOverlapGroups(subscriptions, dismissedOverlaps);

  const annualSaving = totalAnnualSaving(
    subscriptions,
    Object.fromEntries(
      subscriptions.flatMap((s) => {
        const p = annualPrices[annualHintKey(currentAccountId ?? '', s.id)];
        return p ? [[s.id, p] as [string, number]] : [];
      }),
    ),
  );

  const cancelledSavings = computeCancelledSavings(subscriptions, userCurrency);

  const status = accountListStatus({ currentAccountId, loadedAccountId, errorAccountId });
  if (subscriptions.length === 0 && status !== 'ready') {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <LoadGate failed={status === 'failed'} onRetry={loadSubscriptions} />
      </SafeAreaView>
    );
  }

  if (subscriptions.length === 0) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <View style={styles.center}>
          <Ionicons name="repeat-outline" size={56} color={theme.colors.textTertiary} />
          <Text style={styles.emptyTitle}>{t('subscriptionManager.emptyTitle')}</Text>
          <Text style={styles.emptyText}>{t('subscriptionManager.emptyDescription')}</Text>
          <InsuranceLink />
          {canEdit && (
            <TouchableOpacity
              style={styles.addButton}
              onPress={() => router.push('/subscriptions/new' as any)}
            >
              <Ionicons name="add" size={20} color={theme.colors.textInverse} />
              <Text style={styles.addButtonText}>{t('subscriptionManager.addFirst')}</Text>
            </TouchableOpacity>
          )}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Monthly total card */}
        <View style={styles.totalCard}>
          <Text style={styles.totalLabel}>{t('subscriptionManager.monthlyTotal')}</Text>
          <Text style={styles.totalAmount}>{formatCurrency(monthlyTotal, userCurrency as any)}</Text>
          <Text style={styles.totalSub}>{t('subscriptionManager.activeCount', { count: activeSubscriptions.length })}</Text>
        </View>

        <InsuranceLink />

        {annualSaving && (
          <View style={styles.totalCard}>
            <Text style={styles.totalSub}>
              {t('subscriptionManager.annual.summary', {
                amount: formatCurrency(annualSaving.total, annualSaving.currencyCode as any),
                count: annualSaving.count,
              })}
            </Text>
          </View>
        )}

        {cancelledSavings && (
          <View style={styles.totalCard}>
            <Text style={styles.totalSub}>
              {t('subscriptionManager.savedSummary', {
                amount: formatCurrency(cancelledSavings.monthly, cancelledSavings.currencyCode as any),
                count: cancelledSavings.count,
              })}
            </Text>
            {cancelledSavings.cumulative > 0 && (
              <Text style={styles.totalSub}>
                {t('subscriptionManager.savedCumulative', {
                  amount: formatCurrency(cancelledSavings.cumulative, cancelledSavings.currencyCode as any),
                })}
              </Text>
            )}
          </View>
        )}

        {overlapGroups.map((g) => (
          <OverlapCard
            key={g.key}
            group={g}
            canEdit={canEdit}
            onDismiss={() => dismissOverlap(g.key)}
            onCancel={openCancel}
          />
        ))}

        {/* List / Calendar toggle */}
        <View style={styles.toggleRow}>
          <TouchableOpacity
            style={[styles.toggleBtn, viewMode === 'list' && styles.toggleBtnActive]}
            onPress={() => setViewMode('list')}
          >
            <Ionicons
              name="list-outline"
              size={16}
              color={viewMode === 'list' ? theme.colors.primary : theme.colors.textTertiary}
            />
            <Text style={[styles.toggleLabel, viewMode === 'list' && styles.toggleLabelActive]}>
              {t('subscriptionManager.listView')}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.toggleBtn, viewMode === 'calendar' && styles.toggleBtnActive]}
            onPress={() => setViewMode('calendar')}
          >
            <Ionicons
              name="calendar-outline"
              size={16}
              color={viewMode === 'calendar' ? theme.colors.primary : theme.colors.textTertiary}
            />
            <Text style={[styles.toggleLabel, viewMode === 'calendar' && styles.toggleLabelActive]}>
              {t('subscriptionManager.calendarView')}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Calendar view */}
        {viewMode === 'calendar' && (
          <SubscriptionCalendarView
            subscriptions={subscriptions}
            selectedMonth={calendarMonth}
            selectedYear={calendarYear}
            onPrevMonth={goToPrevMonth}
            onNextMonth={goToNextMonth}
            isCurrentPeriod={isCurrentCalendarPeriod}
            userCurrency={userCurrency}
          />
        )}

        {/* List view */}
        {viewMode === 'list' && (
          <View>
            {activeSubscriptions.length > 0 && (
              <Text style={styles.sectionTitle}>{t('subscriptionManager.activeTitle')}</Text>
            )}
            {activeSubscriptions.map(renderSubscriptionCard)}
            {inactiveSubscriptions.length > 0 && (
              <Text style={styles.sectionTitle}>{t('subscriptionManager.cancelledTitle')}</Text>
            )}
            {inactiveSubscriptions.map(renderSubscriptionCard)}
          </View>
        )}
      </ScrollView>

      {canEdit && (
        <TouchableOpacity
          accessibilityRole="button" accessibilityLabel={t('a11y.add')}
          style={[styles.fab, { bottom: 24 }]}
          onPress={() => router.push('/subscriptions/new' as any)}
          activeOpacity={0.8}
        >
          <Ionicons name="add" size={28} color={theme.colors.textInverse} />
        </TouchableOpacity>
      )}
    </SafeAreaView>
  );
}

const createStyles = (theme: Theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  center: {
    flex: 1,
    justifyContent: 'center' as const,
    alignItems: 'center' as const,
    padding: theme.spacing[6],
    gap: theme.spacing[3],
  },
  scrollContent: {
    padding: theme.spacing[4],
    paddingBottom: theme.spacing[20],
  },
  totalCard: {
    backgroundColor: theme.colors.primary,
    borderRadius: theme.borderRadius.xl,
    padding: theme.spacing[5],
    alignItems: 'center' as const,
    marginBottom: theme.spacing[3],
    ...theme.shadows.sm,
  },
  totalLabel: {
    ...theme.textStyles.caption,
    color: 'rgba(255,255,255,0.8)',
    textTransform: 'uppercase' as const,
    marginBottom: theme.spacing[1],
  },
  totalAmount: {
    ...theme.textStyles.h1,
    color: theme.colors.textInverse,
    fontFamily: fontFamilies.bold,
  },
  totalSub: {
    ...theme.textStyles.bodySm,
    color: 'rgba(255,255,255,0.7)',
    marginTop: theme.spacing[1],
  },
  toggleRow: {
    flexDirection: 'row' as const,
    backgroundColor: theme.colors.surfaceSecondary,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[1],
    marginBottom: theme.spacing[4],
    gap: theme.spacing[1],
  },
  toggleBtn: {
    flex: 1,
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    gap: theme.spacing[1.5],
    paddingVertical: theme.spacing[2],
    borderRadius: theme.borderRadius.md,
  },
  toggleBtnActive: {
    backgroundColor: theme.colors.surface,
    ...theme.shadows.sm,
  },
  toggleLabel: {
    ...theme.textStyles.bodySm,
    color: theme.colors.textTertiary,
    fontFamily: fontFamilies.medium,
  },
  toggleLabelActive: {
    color: theme.colors.primary,
    fontWeight: '600' as const,
  },
  sectionTitle: {
    ...theme.textStyles.label,
    color: theme.colors.textTertiary,
    marginBottom: theme.spacing[2],
  },
  card: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.borderRadius.lg,
    padding: theme.spacing[4],
    marginBottom: theme.spacing[3],
    borderWidth: 1,
    borderColor: theme.colors.borderLight,
    ...theme.shadows.sm,
  },
  cardInactive: {
    opacity: 0.65,
  },
  cardHeader: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[3],
  },
  iconContainer: {
    width: 44,
    height: 44,
    borderRadius: theme.borderRadius.md,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
  },
  cardInfo: {
    flex: 1,
    gap: theme.spacing[0.5],
  },
  subName: {
    ...theme.textStyles.bodyMedium,
    flex: 1,
    color: theme.colors.textPrimary,
  },
  cycleLabel: {
    ...theme.textStyles.caption,
    color: theme.colors.textTertiary,
  },
  cardLine: {
    flexDirection: 'row' as const,
    justifyContent: 'space-between' as const,
    columnGap: theme.spacing[2],
  },
  cardLineWrap: {
    flexWrap: 'wrap' as const,
  },
  amount: {
    ...theme.textStyles.bodyMedium,
    color: theme.colors.textPrimary,
    fontFamily: fontFamilies.semiBold,
  },
  renewalLabel: {
    ...theme.textStyles.caption,
  },
  inactiveLabel: {
    ...theme.textStyles.caption,
    color: theme.colors.textTertiary,
  },
  textInactive: {
    color: theme.colors.textTertiary,
  },
  deleteBtn: {
    padding: theme.spacing[1],
    alignSelf: 'center' as const,
  },
  fab: {
    position: 'absolute' as const,
    right: theme.spacing[5],
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: theme.colors.primary,
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    ...theme.shadows.md,
  },
  emptyTitle: {
    ...theme.textStyles.h3,
    color: theme.colors.textPrimary,
    textAlign: 'center' as const,
  },
  emptyText: {
    ...theme.textStyles.body,
    color: theme.colors.textTertiary,
    textAlign: 'center' as const,
  },
  addButton: {
    flexDirection: 'row' as const,
    alignItems: 'center' as const,
    gap: theme.spacing[2],
    backgroundColor: theme.colors.primary,
    paddingHorizontal: theme.spacing[5],
    paddingVertical: theme.spacing[3],
    borderRadius: theme.borderRadius.md,
    marginTop: theme.spacing[2],
  },
  addButtonText: {
    ...theme.textStyles.button,
    color: theme.colors.textInverse,
  },
});
