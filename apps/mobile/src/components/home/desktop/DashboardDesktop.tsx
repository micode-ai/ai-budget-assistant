import { useCallback, useEffect, useMemo, useState } from 'react';
import { View, ScrollView, ActivityIndicator, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { useTheme, useStyles, type Theme } from '@/theme';
import { NewBadgeModal } from '@/components/gamification/NewBadgeModal';
import { useHomeScreenData } from '@/hooks/useHomeScreenData';
import { useWebFirstRun } from '@/hooks/useWebFirstRun';
import { useDashboardReadiness } from '@/hooks/useDashboardReadiness';
import { SafeToSpendSheet } from '@/components/home/SafeToSpendSheet';
import { SECOND_RAIL_MIN_WIDTH } from '@/components/webLayout.constants';
import { useFirstWeekCard } from '@/features/firstWeek/useFirstWeekCard';
import { forYouAllowedByFirstWeek } from '@/features/firstWeek/firstWeekReadiness';
import type { FirstWeekOpenId } from '@/features/firstWeek/firstWeekSteps';
import { useFirstWeekStore } from '@/stores/firstWeekStore';
import { toDateInputValue } from '@/utils/dateInput';
import { usePurchaseRequestStore } from '@/stores/purchaseRequestStore';
import { useUserSubscriptionStore } from '@/stores/userSubscriptionStore';
import { isPurchaseRequestAccount } from '@/features/dashboard/attentionEnrichment';
import type { HomeWidgetContext } from '@/components/home/HomeWidgetContext';
import { FocusColumn } from './FocusColumn';
import { DashboardRail } from './DashboardRail';
import { FirstRunPanel } from './FirstRunPanel';
import { ArchivedBanner } from '@/components/account/ArchivedBanner';
import { CreateDialog } from '@/components/expenses/desktop/CreateDialog';
import { ReceiptDialog } from '@/components/expenses/desktop/ReceiptDialog';
import { VoiceDialog } from '@/components/expenses/desktop/VoiceDialog';
import { BudgetCreateDialog } from '@/components/budgets/desktop/BudgetCreateDialog';
import { SetBalanceDialog } from '@/components/wallet/desktop/SetBalanceDialog';
import { ExchangeDialog } from '@/components/wallet/desktop/ExchangeDialog';
import { TransferDialog } from '@/components/wallet/desktop/TransferDialog';
import { ConverterDialog } from '@/components/wallet/desktop/ConverterDialog';
import { resolveDialogAction, type DashboardDialogKind } from '@/features/dashboard/dashboardDialogs';
import { resolveRailQuickLinks } from '@/features/dashboard/railQuickLinks';
import { useForYouSuggestion } from '@/features/forYou/useForYouSuggestion';
import { useHomeTotalHint } from '@/features/contextHints/useHomeTotalHint';
import { PostSaveHintSlot } from '@/components/shared/PostSaveHintSlot';
import { HOME_SLOT_ORDER, pickScreenSlot } from '@/features/contextHints/pickScreenSlot';
import { ALL_ACCOUNTS_FEATURE_ID } from '@/features/contextHints/contextHintConstants';
import { selectUnreadAlerts } from '@/features/alerts/alertPresentation';
import { useAlertStore } from '@/stores/alertStore';
import type { ExpenseCreatePrefill } from '@/components/expenses/create/ExpenseCreateForm';

/**
 * Desktop web dashboard (`docs/design/2026-09-05-dashboard-web.md`). A fluid
 * focus column on the left (the "lead story" — Safe to Spend + Net Profit,
 * Income & Expenses, Monthly Budget, see `FocusColumn`) and a fixed-width
 * standing rail on the right (see `DashboardRail`), both inside ONE page
 * scroll — mirrors the reference/Analytics/Budgets screens' single-
 * `ScrollView` rule; no independent scroller per column. Reuses
 * `useHomeScreenData()` unchanged (read-only for this task) — every number
 * here is computed exactly where it already was.
 *
 * **Pull-to-refresh is dropped, with no substitute** — same precedent as
 * `ExpensesDesktop`/`BudgetsDesktop`, both of which drop `onRefresh` too.
 *
 * **Round 6 added a second rail column** at/above `SECOND_RAIL_MIN_WIDTH`
 * (`webLayout.constants.ts`) — `DashboardRail` now owns deciding and sizing
 * how many physical rail columns to render (see its own doc comment for the
 * row-major split); this component only computes and passes the boolean
 * that decides which regime applies, via the same `useWindowDimensions()`
 * pattern `ExpensesDesktop`/`AnalyticsDesktop` already use for their own
 * width-conditional regimes (`FACET_RAIL_MIN_WIDTH`/`isWideGrid`).
 *
 * **The orange hero and the quick-action strip are retired here.**
 * `WebTopBar` (mounted by `WebShell`, above this component in the tree)
 * already carries account/currency/alerts/settings; the rail's own fixed
 * quick-list (`DashboardRail`'s `RailQuickActions`) replaces the strip's four
 * capture actions, and the rail's `RailQuickLinks` card carries the rest of
 * what the user has enabled (exchange, converter, transfers, subscriptions,
 * shopping) — the gap the design spec left open, and the only route to
 * `/converter` on desktop, since the strip was its single entry point in the
 * whole app. `HomeQuickActionStrip.tsx` itself is untouched — it simply isn't
 * part of this tree.
 *
 * **Three states, not one** (`useWebFirstRun`), and this component is the one
 * place that branches between them: a bounded loading state while the
 * transaction pulls are unanswered, the first-run state, and the ordinary
 * dashboard. The two-column split belongs to the ordinary dashboard ALONE —
 * `FocusColumn` and `DashboardRail` know nothing about the other two states
 * and are never mounted in them.
 *
 * The first-run state gets ONE full-width composition instead (see
 * `FirstRunPanel`). The split was tried first, on the argument that the
 * layout the user learns should be the layout they will use; it was reversed
 * against a deployed build, where at 1920 it left roughly 600px of empty rail
 * beside the content holding a single small card. An empty rail teaches
 * nothing — the rail is a container for user-configurable widgets, and a user
 * with no data has no widgets. The loading state is a bare centred spinner
 * for the same reason: a 300px column standing empty for up to five seconds
 * reads as a broken column, not as a promise.
 *
 * **The two Phase B reads are issued here and nowhere else.** Everything else
 * on this screen reuses data the app already loads; the pending
 * purchase-request count and the subscription list are the only two extra GETs
 * the desktop dashboard makes, and they exist solely to fill two of the five
 * kinds in "Needs your attention". They live in this component rather than in
 * `useHomeScreenData` precisely because the phone shares that hook and must
 * not gain two requests it has no use for. Both are fire-and-forget: see the
 * effect below for why an attention list that never receives them is a correct
 * outcome and not a degraded one.
 */
export function DashboardDesktop() {
  const [safeToSpendSheetVisible, setSafeToSpendSheetVisible] = useState(false);

  /**
   * Which dialog is open over the dashboard, and the prefill the receipt
   * scanner's "Edit" hands to the manual form.
   *
   * ONE slot for the whole screen. Three surfaces open dialogs — the first-run
   * entry cards, the first-week card's steps, and the ordinary rail's quick
   * actions — and several of their destinations overlap. A slot per surface
   * would let two be open at once and would give the same action two
   * implementations; `resolveDialogAction` is the single table that says which
   * route becomes which dialog, so a route can only ever open one thing.
   *
   * Held here rather than in `FirstRunPanel` or `DashboardRail` because the
   * panel unmounts the instant the first transaction lands, and the rail is
   * mounted only in the other branch — see the mount site at the bottom of this
   * file. `createPrefill` is cleared on close so a later, unrelated open of the
   * expense dialog does not resurrect a previous scan's values.
   */
  const [dialog, setDialog] = useState<DashboardDialogKind | null>(null);
  const [createPrefill, setCreatePrefill] = useState<ExpenseCreatePrefill | null>(null);
  const closeDialog = useCallback(() => {
    setDialog(null);
    setCreatePrefill(null);
  }, []);

  /**
   * Every surface hands a ROUTE here, never a dialog kind, so the table stays
   * the only thing that knows which routes resolve in place. An entry whose
   * route has no dialog navigates, exactly as it does on the phone.
   */
  const openRoute = useCallback((route: string) => {
    const action = resolveDialogAction(route);
    if (action.kind === 'dialog') setDialog(action.dialog);
    else router.push(action.route as never);
  }, []);
  const theme = useTheme();
  const styles = useStyles(createStyles);
  const { width } = useWindowDimensions();
  const showSecondRail = width >= SECOND_RAIL_MIN_WIDTH;

  const { view: firstRunView, skip: skipFirstRun } = useWebFirstRun();

  /**
   * Which figures the screen may state as fact yet (ABA-521). Two uses below:
   * one centred loader while NOTHING has answered, and a per-domain flag
   * handed to every widget through `widgetCtx` so a partial load draws dashes
   * rather than zeros. See `resolveDashboardReadiness` for why a partial state
   * must still render.
   */
  const readiness = useDashboardReadiness();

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
    currentAccountId,
    widgetVisibility,
    widgetOrder,
    quickActionVisibility,
    quickActionOrder,
    monthlyBudgetSummary,
    totalBudget,
    budgetUsedPercent,
    remaining,
    widgetRefreshKey,
    safeToSpendData,
    hasSafeToSpend,
    rates,
  } = useHomeScreenData();

  // ---- Phase B: the two extra reads --------------------------------------
  //
  // The only two things "Needs your attention" can show that the dashboard was
  // not already loading. They are issued HERE rather than in
  // `useHomeScreenData`, which the phone shares — this component is reached
  // only through `DashboardView.web.tsx` at desktop width, so mobile issues
  // neither request. `AttentionPanel` reads the results off these same two
  // stores, the way it already reads alerts, invitations and budgets.
  const loadPendingPurchaseRequests = usePurchaseRequestStore((s) => s.loadPendingCount);
  const loadSubscriptions = useUserSubscriptionStore((s) => s.loadSubscriptions);

  useEffect(() => {
    if (!currentAccountId) return;

    // Both reads are ENRICHMENT. Neither is awaited, neither gates a render,
    // and a list that never receives them is simply shorter — never an error,
    // never a placeholder row, never a spinner outliving the rest of the
    // screen. Both store loaders already swallow their own failure internally
    // (`purchaseRequestStore` silently, `userSubscriptionStore` into its own
    // `error` field, which nothing on this screen reads), so these handlers
    // are inert today by construction. They are here so that a loader which
    // later starts rethrowing degrades into the `inflationShieldStore`
    // precedent — one warning, screen carries on — instead of an unhandled
    // rejection on the one screen built to be worth staying on.
    void loadSubscriptions().catch((e) =>
      console.warn('[DashboardDesktop] loadSubscriptions failed', e),
    );

    // Non-personal accounts only. A personal account has no other members to
    // vote, so this asks a question whose answer is already known. The panel
    // applies the SAME predicate before showing the row — nothing zeroes
    // `pendingCount` on an account switch, so gating only the request would
    // leave a shared account's queue on screen after switching to a personal
    // one.
    if (isPurchaseRequestAccount(currentAccountType)) {
      void loadPendingPurchaseRequests().catch((e) =>
        console.warn('[DashboardDesktop] loadPendingCount failed', e),
      );
    }
  }, [currentAccountId, currentAccountType, loadSubscriptions, loadPendingPurchaseRequests]);

  /**
   * The rail's quick-links card (`RailQuickLinks`): the quick actions that are
   * NOT capture actions — exchange, converter, transfers, subscriptions, and
   * the two shopping destinations. Resolved HERE, beside the first-week card's
   * state, so the rail keeps holding no opinion of its own about
   * what it may show; `railQuickLinks.ts` owns every rule.
   *
   * Read from `quickActionStore` on purpose, unlike the fixed capture card
   * above it: those four actions are part of the layout's shape, these are
   * "whichever shortcuts this user wants on their home screen" — which is
   * exactly what Settings -> Widgets -> Quick actions already means on the
   * phone. One settings screen therefore governs both platforms, with no
   * second desktop list to keep in sync.
   */
  const quickLinks = useMemo(
    () =>
      resolveRailQuickLinks({
        order: quickActionOrder,
        visibility: quickActionVisibility,
        accountType: currentAccountType,
        canEdit,
      }),
    [quickActionOrder, quickActionVisibility, currentAccountType, canEdit],
  );

  // Either branch that draws the first-week card is on screen: the first-run
  // panel (as a band) or the ordinary dashboard (in the rail). Never behind the
  // initial loader — a card that ticks and stamps "all set" while nothing is
  // drawn would spend its one "all set" showing on a spinner.
  const firstRunShown = firstRunView === 'first-run' && !readiness.showInitialLoader;
  const dashboardMounted = firstRunView === 'dashboard' && !readiness.showInitialLoader;

  // The first-week card (replaces the old setup checklist on desktop — one
  // checklist on both platforms). Called ONCE here and passed down, like
  // `useForYouSuggestion`: only one dashboard is mounted at a time
  // (`DashboardView.web.tsx` picks this or `DashboardMobile` by width), so
  // there is a single writer of its ticks and stamps. Steps resolve through
  // `openRoute`, so a step opens the same dialog the quick actions do, or
  // navigates (the goal step) — `resolveDialogAction` stays the one table.
  const firstWeek = useFirstWeekCard({ enabled: firstRunShown || dashboardMounted });
  const firstWeekEndedOn = useFirstWeekStore((s) => s.progress.endedOn);
  const { open: openFirstWeek } = firstWeek;
  const openFirstWeekStep = useCallback(
    (id: FirstWeekOpenId) => openFirstWeek(id, openRoute),
    [openFirstWeek, openRoute],
  );

  // Once per dashboard (see `useForYouSuggestion`), gated on the transaction readiness — and only
  // while the dashboard branch (and with it the rail that shows the card) is mounted, so no pick is
  // made and persisted behind the loader or the first-run panel.
  //
  // Also gated off while the first-week card is visible and until the day
  // after it ended (`forYouAllowedByFirstWeek`) — the same call `DashboardMobile` makes.
  // H2 under the month total, decided once here like "For you". The focus column's attention panel
  // draws every unread anomaly alert, and an alert on screen silences hints.
  const anomalyVisible = useAlertStore((s) => selectUnreadAlerts(s.alerts).length > 0);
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
    anomalyVisible,
    suppressed: homeTotalSuppressed,
  });
  const homeTotalHint = dashboardMounted ? homeTotal.view : null;

  const forYou = useForYouSuggestion({
    enabled: widgetVisibility.forYou && dashboardMounted,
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
    <View style={styles.container}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content}>
        <ArchivedBanner />
        {firstRunView === 'wait' || readiness.showInitialLoader ? (
          <View style={styles.loading}>
            <ActivityIndicator size="large" color={theme.colors.primary} />
          </View>
        ) : firstRunView === 'first-run' ? (
          <FirstRunPanel
            onSkip={skipFirstRun}
            firstWeek={firstWeek.state}
            firstWeekPartner={firstWeek.partner}
            onOpenFirstWeekStep={openFirstWeekStep}
            onDismissFirstWeek={firstWeek.dismiss}
            onOpenRoute={openRoute}
          />
        ) : (
          <View style={styles.layout}>
            <View style={styles.focusColumn}>
              {/* Mounted only with the dashboard branch: nothing is claimed behind the loader. */}
              <PostSaveHintSlot
                landing="home"
                screen={{ firstWeekVisible: firstWeek.state.kind !== 'hidden', anomalyVisible }}
                onShown={onTopHintShown}
                containerStyle={styles.topHint}
              />
              <FocusColumn
                ctx={widgetCtx}
                onOpenSafeToSpend={() => setSafeToSpendSheetVisible(true)}
              />
            </View>
            {/* No sizing wrapper here (round 6) — `DashboardRail` renders its
                own 300px column(s) and owns their width entirely, whether one
                or two are shown. */}
            <DashboardRail
              ctx={widgetCtx}
              widgetOrder={widgetOrder}
              secondRailVisible={showSecondRail}
              firstWeek={firstWeek.state}
              firstWeekPartner={firstWeek.partner}
              onOpenFirstWeekStep={openFirstWeekStep}
              onDismissFirstWeek={firstWeek.dismiss}
              quickLinks={quickLinks}
              onOpenRoute={openRoute}
            />
          </View>
        )}
      </ScrollView>

      {/* Safe-to-Spend breakdown. `SheetDialog` inside it decides its own
          chrome from the width, so this call site is now identical to the
          phone's — there is no `desktop` flag left to forget. */}
      <SafeToSpendSheet
        visible={safeToSpendSheetVisible}
        onClose={() => setSafeToSpendSheetVisible(false)}
        data={safeToSpendData}
      />
      {/* Every dashboard flow that resolves in place, as dialogs over the
          dashboard rather than routes that replace it — this screen's own
          thesis is that navigating away IS the user leaving. Opened by three
          surfaces (first-run entry cards, first-week card steps, rail quick
          actions), all of which hand a route to `openRoute` above.

          **Mounted HERE, outside the `firstRunView` branch above, and that
          placement is load-bearing.** Saving the first transaction flips
          `firstRunView` from `'first-run'` to `'dashboard'` immediately (the
          store count is updated optimistically, `shouldMarkFirstRunSeen` sees
          it, `markSeen` fires), which unmounts `FirstRunPanel`. A dialog
          rendered as that panel's child would be torn down in the same commit
          — the receipt scanner's "Scan another"/"Done" choice would disappear
          from under the user at the exact moment they earned it. As a sibling
          it survives, and the dashboard behind it is already populated when
          they close it. The rail's own dialogs need the same treatment for the
          mirror-image reason: the rail is mounted only in the OTHER branch. */}
      {dialog === 'expense' && (
        <CreateDialog kind="expense" initial={createPrefill ?? undefined} onClose={closeDialog} />
      )}
      {dialog === 'income' && <CreateDialog kind="income" onClose={closeDialog} />}
      {dialog === 'receipt' && (
        <ReceiptDialog
          onClose={closeDialog}
          onEdit={(prefill) => {
            // "Edit" on the confirm card: the scan is close but the user wants
            // the full form. On the phone this pushes `/expense/new`; here it
            // becomes a dialog swap, so the hand-off never leaves the
            // dashboard. Both carry the same object (`buildReceiptPrefill`).
            setCreatePrefill(prefill);
            setDialog('expense');
          }}
        />
      )}
      {dialog === 'voice' && <VoiceDialog onClose={closeDialog} />}
      {dialog === 'budget' && <BudgetCreateDialog onClose={closeDialog} />}
      {dialog === 'wallet' && <SetBalanceDialog onClose={closeDialog} />}
      {/* The rail quick-links card's three form-shaped destinations. Siblings
          here for the same reason as every dialog above them — and because
          this rail is mounted in only one of the two `firstRunView` branches,
          so a dialog held inside it would not exist in the other. */}
      {dialog === 'exchange' && <ExchangeDialog onClose={closeDialog} />}
      {dialog === 'transfer' && <TransferDialog onClose={closeDialog} />}
      {dialog === 'converter' && <ConverterDialog onClose={closeDialog} />}

      <NewBadgeModal />
    </View>
  );
}

const createStyles = (theme: Theme) => ({
  container: {
    flex: 1,
    // Must paint its own ground — a transparent tree shows React
    // Navigation's light default through it (see `ExpensesDesktop`'s
    // identical comment; this shipped once already and was invisible to
    // types, tests and three reviews).
    backgroundColor: theme.colors.background,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: theme.spacing[5],
    paddingBottom: theme.spacing[8],
  },
  // The loading state, and the one this screen must never skip: on web a
  // failed pull is indistinguishable from an empty account, so drawing the
  // ordinary (empty) dashboard while the request is in flight is what makes
  // an offline first paint look like a brand-new account. Bounded — see
  // `FIRST_RUN_WAIT_TIMEOUT_MS`.
  loading: {
    alignItems: 'center' as const,
    justifyContent: 'center' as const,
    paddingVertical: theme.spacing[20],
  },
  layout: {
    flexDirection: 'row' as const,
    alignItems: 'flex-start' as const,
    gap: theme.spacing[5],
  },
  // Fluid — fills whatever the rail leaves behind. `minWidth: 0` stops a
  // wide-content child (the net-profit chart) from forcing this flex item
  // past its measured width, a standard RN-web flex-row gotcha.
  focusColumn: {
    flex: 1,
    minWidth: 0,
  },
  topHint: {
    marginBottom: theme.spacing[4],
  },
});
