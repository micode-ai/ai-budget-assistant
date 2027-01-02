import { View, ScrollView, RefreshControl } from 'react-native';
import { useCallback, useState } from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme, useStyles, type Theme } from '@/theme';
import { NewBadgeModal } from '@/components/gamification/NewBadgeModal';
import { useIsDesktopWeb } from '@/components/webLayout.constants';
import { useHomeScreenData } from '@/hooks/useHomeScreenData';
import { HomeHeroHeader } from '@/components/home/HomeHeroHeader';
import { WidgetBoundary } from '@/components/home/WidgetBoundary';
import { HomeQuickActionStrip } from '@/components/home/HomeQuickActionStrip';
import { SafeToSpendSheet } from '@/components/home/SafeToSpendSheet';
import { InvestmentCard, renderHomeWidget, type HomeWidgetContext } from '@/components/home/HomeWidgetSwitch';
import type { QuickActionKey } from '@/stores/quickActionStore';
import { DemoBanner } from '@/components/demo/DemoBanner';
import { ArchivedBanner } from '@/components/account/ArchivedBanner';
import { IosInstallCard } from '@/components/home/IosInstallCard';
import { useDashboardReadiness } from '@/hooks/useDashboardReadiness';
import { useForYouSuggestion } from '@/features/forYou/useForYouSuggestion';
import { useHomeTotalHint } from '@/features/contextHints/useHomeTotalHint';
import { PostSaveHintSlot } from '@/components/shared/PostSaveHintSlot';
import { HOME_SLOT_ORDER, pickScreenSlot } from '@/features/contextHints/pickScreenSlot';
import { ALL_ACCOUNTS_FEATURE_ID } from '@/features/contextHints/contextHintConstants';
import { useRouter } from 'expo-router';
import { FirstWeekCard } from '@/components/home/FirstWeekCard';
import { BackupReminderCard } from '@/components/home/BackupReminderCard';
import { useFirstWeekCard } from '@/features/firstWeek/useFirstWeekCard';
import { forYouAllowedByFirstWeek } from '@/features/firstWeek/firstWeekReadiness';
import { useFirstWeekStore } from '@/stores/firstWeekStore';
import { toDateInputValue } from '@/utils/dateInput';

export function DashboardMobile() {
  const [safeToSpendSheetVisible, setSafeToSpendSheetVisible] = useState(false);
  const theme = useTheme();
  const styles = useStyles(createStyles);
  // On desktop web the full-width WebTopBar carries the account/currency/alerts/
  // settings controls, so the hero's control row + divider are hidden there.
  const isDesktopWeb = useIsDesktopWeb();

  const {
    canEdit,
    currency,
    walletSummary,
    convertedIncomeTotal,
    convertedExpenseTotal,
    level,
    levelProgress,
    currentStreak,
    investmentSummary,
    lentDebts,
    borrowedDebts,
    convertedLentTotal,
    convertedBorrowedTotal,
    currentAccountType,
    widgetVisibility,
    widgetOrder,
    quickActionVisibility,
    quickActionOrder,
    unreadAlertCount,
    monthlyBudgetSummary,
    totalBudget,
    budgetUsedPercent,
    remaining,
    refreshing,
    widgetRefreshKey,
    onRefresh,
    safeToSpendData,
    hasSafeToSpend,
    rates,
  } = useHomeScreenData();

  // De-dupe so a duplicate in the stored order can't render an action twice.
  const visibleQuickActions: QuickActionKey[] = [...new Set(quickActionOrder)].filter((k) => quickActionVisibility[k]);
  // The header's bottom padding only exists to let the strip's icons overlap up
  // into the orange. With no strip (viewer role, or every action hidden), drop it.
  const showQuickActions = canEdit && visibleQuickActions.length > 0;

  // Once per dashboard, before the widget list, so an empty suggestion takes no slot.
  // Native is always ready (`resolveDashboardReadiness` short-circuits). On web a failed
  // /expenses or /incomes pull is swallowed and still ends a hydrate cycle with empty stores,
  // so the gate needs the same pull-landed readiness the desktop uses.
  const readiness = useDashboardReadiness();
  const router = useRouter();
  const firstWeek = useFirstWeekCard({ enabled: true });
  const firstWeekEndedOn = useFirstWeekStore((s) => s.progress.endedOn);
  // H2 under the month total, decided once here like "For you". The phone home draws no anomaly
  // alert itself (only the hero's unread count), so only the first-week card silences it.
  // One hint per screen: the post-save top slot ranks above H2 (`pickScreenSlot`).
  const [topHint, setTopHint] = useState({ shown: false, offersAllAccounts: false });
  const onTopHintShown = useCallback(
    (shown: boolean, offersAllAccounts: boolean) =>
      setTopHint((p) => (p.shown === shown && p.offersAllAccounts === offersAllAccounts ? p : { shown, offersAllAccounts })),
    [],
  );
  const homeTotalSuppressed =
    pickScreenSlot(HOME_SLOT_ORDER, { homeTop: topHint.shown, homeTotal: true }) !== 'homeTotal';
  const homeTotal = useHomeTotalHint({
    firstWeekVisible: firstWeek.state.kind !== 'hidden',
    suppressed: homeTotalSuppressed,
  });
  const homeTotalHint = homeTotal.view;
  const forYou = useForYouSuggestion({
    enabled: widgetVisibility.forYou,
    // Also wait until H2 is decided, so the suppression below is known before "For you" picks.
    ready: readiness.transactions && homeTotal.decided,
    firstWeekAllows: forYouAllowedByFirstWeek({
      cardVisible: firstWeek.state.kind !== 'hidden',
      endedOn: firstWeekEndedOn,
      today: toDateInputValue(new Date()),
    }),
    // The home never offers one feature twice: while H2 or H3 shows, "For you" skips all-accounts.
    suppressedFeatureIds:
      (homeTotalHint && widgetVisibility.incomeExpenses) || topHint.offersAllAccounts
        ? [ALL_ACCOUNTS_FEATURE_ID]
        : undefined,
  });

  const widgetCtx: HomeWidgetContext = {
    widgetVisibility,
    monthlyBudgetSummary,
    remaining,
    totalBudget,
    budgetUsedPercent,
    convertedIncomeTotal,
    convertedExpenseTotal,
    currency,
    lentDebts,
    borrowedDebts,
    convertedLentTotal,
    convertedBorrowedTotal,
    widgetRefreshKey,
    walletSummary,
    canEdit,
    level,
    levelProgress,
    currentStreak,
    investmentSummary,
    currentAccountType,
    rates,
    safeToSpendData,
    hasSafeToSpend,
    readiness,
    forYou,
    homeTotalHint,
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <DemoBanner />
      <ArchivedBanner />
      {/* Orange Hero Header — the controls row + divider are hidden on desktop
          web, where WebTopBar provides account/currency/alerts/settings. */}
      {!isDesktopWeb && (
        <HomeHeroHeader
          showQuickActions={showQuickActions}
          unreadAlertCount={unreadAlertCount}
          showSafeToSpend={widgetVisibility.safeToSpend}
          hasSafeToSpend={hasSafeToSpend}
          safeToSpendData={safeToSpendData}
          onOpenSafeToSpend={() => setSafeToSpendSheetVisible(true)}
        />
      )}

      {/* Quick Actions — wrapping grid (4 per row); extra rows push content down */}
      {showQuickActions && (
        <HomeQuickActionStrip visibleQuickActions={visibleQuickActions} isDesktopWeb={isDesktopWeb} />
      )}

      {/* Safe-to-Spend breakdown bottom-sheet */}
      <SafeToSpendSheet
        visible={safeToSpendSheetVisible}
        onClose={() => setSafeToSpendSheetVisible(false)}
        data={safeToSpendData}
      />

      <ScrollView
        style={styles.scrollView}
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={theme.colors.primary} />}
      >
        {/* iOS web only: the "Add to Home Screen" guide (a native no-op; ABA-645) */}
        {!isDesktopWeb && <IosInstallCard />}
        <FirstWeekCard
          layout="card"
          state={firstWeek.state}
          partner={firstWeek.partner}
          onOpenStep={(id) => firstWeek.open(id, (route) => router.push(route as never))}
          onDismiss={firstWeek.dismiss}
        />
        <BackupReminderCard suppressed={firstWeek.state.kind !== 'hidden'} />
        <PostSaveHintSlot
          landing="home"
          screen={{ firstWeekVisible: firstWeek.state.kind !== 'hidden' }}
          onShown={onTopHintShown}
          containerStyle={styles.topHint}
        />
        {(() => {
          const investmentEl = currentAccountType === 'investment' && investmentSummary ? (
            <WidgetBoundary key="investment"><InvestmentCard ctx={widgetCtx} /></WidgetBoundary>
          ) : null;

          // De-dupe at the render site: a duplicate key in the stored order
          // would render the same widget twice (doubled card + broken modal).
          const mapped = [...new Set(widgetOrder)].map((key) => renderHomeWidget(key, widgetCtx));

          const els = [investmentEl, ...mapped].filter(Boolean);
          if (!isDesktopWeb) return els;

          // Desktop web: lay the widgets out in two balanced columns
          // (alternating by display order) so the wide viewport isn't a
          // single sparse column. Native/narrow web keep the 1-col list.
          const leftCol = els.filter((_, i) => i % 2 === 0);
          const rightCol = els.filter((_, i) => i % 2 === 1);
          return (
            <View style={styles.webTwoCol}>
              <View style={styles.webCol}>{leftCol}</View>
              <View style={styles.webCol}>{rightCol}</View>
            </View>
          );
        })()}

      </ScrollView>
      <NewBadgeModal />
    </SafeAreaView>
  );
}

const createStyles = (theme: Theme) => ({
  container: {
    flex: 1,
    backgroundColor: theme.colors.background,
  },
  scrollView: {
    flex: 1,
  },
  // Desktop web: two side-by-side widget columns. Each column stacks its cards
  // (cards keep their own marginBottom); columnGap separates the two columns.
  webTwoCol: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    columnGap: theme.spacing[4],
  },
  webCol: {
    flex: 1,
  },
  content: {
    paddingHorizontal: theme.spacing[4],
    paddingBottom: theme.spacing[8],
  },
  topHint: {
    marginTop: theme.spacing[4],
  },
});
