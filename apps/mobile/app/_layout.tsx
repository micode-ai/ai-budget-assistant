import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as SplashScreen from 'expo-splash-screen';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '@/stores/authStore';
import { DatabaseProvider } from '@/db/DatabaseProvider';
import { ThemeProvider, useTheme } from '@/theme';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { AiUsageBadge } from '@/components/AiUsageBadge';
import { UpdatePrompt } from '@/components/UpdatePrompt';
import { WhatsNewSpotlight } from '@/components/whatsNew/WhatsNewSpotlight';
import { FasterCaptureSuggestion } from '@/components/captureSuggestion/FasterCaptureSuggestion';
import { UpgradeGate } from '@/components/UpgradeGate';
import { AlertDialogHost } from '@/components/AlertDialogHost';
import { WebShell } from '@/components/WebShell';
import { useIsDesktopWeb } from '@/components/webLayout.constants';
import { isShellHostedSettingsRoute } from '@/features/settings/settingsRegistry';
import { useOrientationLock } from '@/hooks/useOrientationLock';
import { useAppBootstrap } from '@/hooks/useAppBootstrap';
import { useColdStartGate } from '@/hooks/useColdStartGate';
import { useTransferQueueAutoFlush } from '@/hooks/useTransferQueueAutoFlush';
import { useBankNotificationCapture } from '@/hooks/useBankNotificationCapture';
import { useAuthenticatedBootstrap } from '@/hooks/useAuthenticatedBootstrap';
import { useDeletedAccountNotice } from '@/hooks/useDeletedAccountNotice';
import { useNotificationDeepLink } from '@/hooks/useNotificationDeepLink';
import { useTripInviteDeepLink } from '@/hooks/useTripInviteDeepLink';
import { useGroupLinkDeepLink } from '@/hooks/useGroupLinkDeepLink';
import { useShareIntake } from '@/hooks/useShareIntake';
import { useGenericDeepLink } from '@/hooks/useGenericDeepLink';
import { useOAuthConsentResume } from '@/hooks/useOAuthConsentResume';
import { useFirstRunOnboarding } from '@/hooks/useFirstRunOnboarding';
import { useTelemetryScreenViews } from '@/hooks/useTelemetryScreenViews';
import { useFeatureVisitLedger } from '@/hooks/useFeatureVisitLedger';
import { useClientErrorReporting } from '@/hooks/useClientErrorReporting';

// Keep the splash screen visible while we fetch resources
SplashScreen.preventAutoHideAsync();

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5, // 5 minutes
      gcTime: 1000 * 60 * 30, // 30 minutes
    },
  },
});

function RootNavigator() {
  // A selector, not the whole store: any auth write (isLoading, a user patch) would
  // otherwise re-render every <Stack.Screen> below, like usePathname() did.
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const { t } = useTranslation();
  const theme = useTheme();

  useOrientationLock();

  const { fontsLoaded, isInitializing } = useAppBootstrap();
  const coldStartGateReady = useColdStartGate({ isInitializing, isAuthenticated, fontsLoaded });

  useAuthenticatedBootstrap(isAuthenticated);
  useTransferQueueAutoFlush(isAuthenticated);
  useBankNotificationCapture();
  // Unconditional, not behind the cold-start gate: a foreground service
  // stranded by a crash must be cleaned up whether or not anyone signs in.
  useDeletedAccountNotice();
  useNotificationDeepLink(coldStartGateReady);
  useTripInviteDeepLink(coldStartGateReady, t);
  useGroupLinkDeepLink(coldStartGateReady);
  useOAuthConsentResume(coldStartGateReady);
  useShareIntake(coldStartGateReady);
  useFirstRunOnboarding(coldStartGateReady);
  useGenericDeepLink(isInitializing, isAuthenticated);
  useTelemetryScreenViews(coldStartGateReady);
  useFeatureVisitLedger(coldStartGateReady);
  useClientErrorReporting();

  // Only changes on a window resize, never on navigation — safe to read here
  // even though this component renders every <Stack.Screen> in the app.
  const isDesktopWeb = useIsDesktopWeb();

  if (isInitializing || !fontsLoaded) {
    return null;
  }

  // On desktop web the shell already draws an orange app bar carrying the
  // brand and the navigation, so a secondary screen's own header stacked
  // under it read as two app bars rather than as "you are one level down".
  // Here it becomes a slim page bar on the surface colour instead — same
  // back arrow, same title, but visibly subordinate to the chrome above it.
  // Native and narrow web keep the orange header, which is the only bar there.
  const headerStyle = {
    backgroundColor: isDesktopWeb ? theme.colors.surface : theme.colors.primary,
  };
  const headerTintColor = isDesktopWeb ? theme.colors.textPrimary : theme.colors.textInverse;
  const headerTitleStyle = {
    fontFamily: theme.fonts.bold,
    fontSize: isDesktopWeb ? 16 : 18,
  };

  // A settings screen the desktop shell hosts already has the shell's left
  // pane beside it saying where you are and what else there is, so its stack
  // header is redundant — and its back arrow is a false promise, leaving
  // settings entirely instead of returning to that pane list. Same move as
  // `app/(tabs)/_layout.tsx`'s `headerShown: !isDesktopWeb`, where `WebTopBar`
  // plays the shell's role.
  //
  // Every settings route destined to become a pane calls this, whether or not
  // it is one yet: the registry answers, so a later wave that flips one entry
  // from `link` to `pane` needs no edit here, and a route still rendered as a
  // full page keeps its header rather than stranding the user. Below
  // `DESKTOP_MIN_WIDTH` and on native nothing changes.
  const settingsHeaderShown = (routeName: string) =>
    !(isDesktopWeb && isShellHostedSettingsRoute(routeName));

  return (
    <>
      <WebShell>
        <Stack
          screenOptions={{
            headerShown: false,
            headerStyle,
            headerTintColor,
            headerTitleStyle,
            // Centred on a phone; left-aligned on desktop, where a centred
            // title in a full-window bar floats far from the back arrow it
            // belongs to.
            headerTitleAlign: isDesktopWeb ? 'left' : 'center',
            contentStyle: { backgroundColor: theme.colors.background },
          }}
        >
        <Stack.Screen name="(auth)" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="expense/new"
          options={{
            presentation: 'modal',
            headerShown: true,
            title: t('nav.newExpense'),
          }}
        />
        <Stack.Screen
          name="expense/location"
          options={{
            presentation: 'modal',
            headerShown: true,
            title: t('location.pickerTitle'),
          }}
        />
        <Stack.Screen
          name="expense/voice"
          options={{
            presentation: 'modal',
            headerShown: true,
            title: t('voice.title'),
            headerRight: () => <AiUsageBadge />,
          }}
        />
        <Stack.Screen
          name="expense/receipt"
          options={{
            presentation: 'modal',
            headerShown: false,
            title: t('receipt.title'),
          }}
        />
        <Stack.Screen
          name="expense/[id]"
          options={{
            headerShown: true,
            title: t('nav.expenseDetails'),
          }}
        />
        <Stack.Screen
          name="merchant/[name]"
          options={{
            headerShown: true,
            title: t('merchantDetail.title'),
          }}
        />
        <Stack.Screen
          name="expense/merge"
          options={{
            headerShown: true,
            title: t('expenses.merge.title'),
          }}
        />
        <Stack.Screen
          name="expense/categorize"
          options={{
            headerShown: true,
            title: t('categorize.title'),
          }}
        />
        <Stack.Screen
          name="expense/split"
          options={{
            headerShown: true,
            title: t('receiptSplit.title'),
          }}
        />
        <Stack.Screen
          name="budgets/index"
          options={{
            headerShown: true,
            title: t('plan.allBudgets'),
          }}
        />
        <Stack.Screen
          name="budget/new"
          options={{
            presentation: 'modal',
            headerShown: true,
            title: t('nav.newBudget'),
          }}
        />
        <Stack.Screen
          name="budget/[id]"
          options={{
            headerShown: true,
            title: t('nav.budgetDetails'),
          }}
        />
        <Stack.Screen
          name="account/list"
          options={{
            headerShown: settingsHeaderShown('account/list'),
            title: t('nav.accounts'),
          }}
        />
        <Stack.Screen
          name="account/create"
          options={{
            presentation: 'modal',
            headerShown: true,
            title: t('nav.createAccount'),
          }}
        />
        <Stack.Screen
          name="trip/new"
          options={{
            presentation: 'modal',
            headerShown: true,
            title: t('trip.createTrip'),
          }}
        />
        <Stack.Screen
          name="trip/[id]/settle-up"
          options={{
            headerShown: true,
            title: t('trip.settleUp'),
          }}
        />
        <Stack.Screen
          name="trip/payment-settings"
          options={{
            headerShown: true,
            title: t('trip.paymentSettingsTitle'),
          }}
        />
        <Stack.Screen
          name="account/[id]"
          options={{
            headerShown: true,
            title: t('nav.accountSettings'),
          }}
        />
        <Stack.Screen
          name="account/invite"
          options={{
            presentation: 'modal',
            headerShown: true,
            title: t('nav.inviteMember'),
          }}
        />
        <Stack.Screen
          name="account/join"
          options={{
            presentation: 'modal',
            headerShown: true,
            title: t('nav.joinAccount'),
          }}
        />
        <Stack.Screen
          name="wallet/index"
          options={{
            headerShown: true,
            title: t('wallet.title'),
          }}
        />
        <Stack.Screen
          name="wallet/set-balance"
          options={{
            presentation: 'modal',
            headerShown: true,
            title: t('wallet.setInitialBalance'),
          }}
        />
        <Stack.Screen
          name="wallet/exchange/index"
          options={{
            presentation: 'modal',
            headerShown: true,
            title: t('exchange.title'),
          }}
        />
        <Stack.Screen
          name="wallet/exchange/[id]"
          options={{
            headerShown: true,
            title: t('exchange.editTitle'),
          }}
        />
        <Stack.Screen
          name="wallet/transfer"
          options={{
            presentation: 'modal',
            headerShown: true,
            title: t('transfer.title'),
          }}
        />
        <Stack.Screen
          name="wallet/transfers"
          options={{
            headerShown: true,
            title: t('transfer.allTransfers'),
          }}
        />
        <Stack.Screen
          name="wallet/exchanges"
          options={{
            headerShown: true,
            title: t('exchange.allExchanges'),
          }}
        />
        <Stack.Screen
          name="wallet/rate-alerts"
          options={{
            headerShown: true,
            title: t('exchange.rateAlerts'),
          }}
        />
        <Stack.Screen
          name="calendar/index"
          options={{
            headerShown: true,
            title: t('calendar.title'),
          }}
        />
        <Stack.Screen
          name="converter"
          options={{
            presentation: 'modal',
            headerShown: true,
            title: t('converter.title'),
          }}
        />
        <Stack.Screen
          name="welcome"
          options={{
            headerShown: true,
            title: '',
            headerBackVisible: false,
            gestureEnabled: false,
          }}
        />
        <Stack.Screen
          name="get-started"
          options={{
            headerShown: false,
            gestureEnabled: false,
          }}
        />
        <Stack.Screen
          name="authorize"
          options={{
            headerShown: true,
            title: t('oauthConsent.title'),
          }}
        />
        <Stack.Screen
          name="subscription"
          options={{
            headerShown: true,
            title: t('subscription.title'),
          }}
        />
        <Stack.Screen
          name="admin"
          options={{
            headerShown: true,
            title: t('nav.adminPanel'),
          }}
        />
        <Stack.Screen
          name="settings/index"
          options={{
            // `/settings` IS the shell on desktop — the same left pane, just
            // with nothing selected — so its header is redundant for the same
            // reason a pane's is, and keeping it would make the first click
            // into a pane shift the whole page by the header's height.
            //
            // It is left no worse labelled than the six panes already are:
            // there too the left pane is the only thing saying where you are,
            // and here it says it by listing settings with nothing selected
            // while the right pane shows who you are signed in as. (The top
            // bar does NOT name it — `sectionTitle` answers for `/settings`,
            // but nothing has rendered that answer since ABA-499.)
            //
            // Not `settingsHeaderShown`: the registry answers "does the shell
            // host this route in its right pane", and this route is the shell
            // rather than something inside it.
            headerShown: !isDesktopWeb,
            title: t('nav.settings'),
          }}
        />
        <Stack.Screen
          name="settings/profile"
          options={{
            headerShown: settingsHeaderShown('settings/profile'),
            title: t('settingsNav.profile'),
          }}
        />
        <Stack.Screen
          name="settings/appearance"
          options={{
            headerShown: settingsHeaderShown('settings/appearance'),
            title: t('settingsNav.appearance'),
          }}
        />
        <Stack.Screen
          name="settings/ai"
          options={{
            headerShown: settingsHeaderShown('settings/ai'),
            title: t('settingsNav.ai'),
          }}
        />
        <Stack.Screen
          name="settings/widgets"
          options={{
            headerShown: settingsHeaderShown('settings/widgets'),
            title: t('settingsNav.widgets'),
          }}
        />
        <Stack.Screen
          name="settings/notifications"
          options={{
            headerShown: settingsHeaderShown('settings/notifications'),
            title: t('settingsNav.notifications'),
          }}
        />
        <Stack.Screen
          name="settings/security"
          options={{
            headerShown: settingsHeaderShown('settings/security'),
            title: t('settingsNav.security'),
          }}
        />
        <Stack.Screen
          name="settings/data"
          options={{
            headerShown: settingsHeaderShown('settings/data'),
            title: t('settingsNav.data'),
          }}
        />
        <Stack.Screen
          name="settings/about"
          options={{
            headerShown: settingsHeaderShown('settings/about'),
            title: t('settingsNav.about'),
          }}
        />
        <Stack.Screen
          name="settings/ai-usage-details"
          options={{
            headerShown: true,
            title: t('aiUsage.totalUsed'),
          }}
        />
        <Stack.Screen
          name="settings/bots"
          options={{
            headerShown: settingsHeaderShown('settings/bots'),
            title: t('settings.bots.title'),
          }}
        />
        <Stack.Screen
          name="settings/email-receipts"
          options={{
            headerShown: settingsHeaderShown('settings/email-receipts'),
            title: t('emailReceipts.title'),
          }}
        />
        <Stack.Screen
          name="settings/developers"
          options={{
            headerShown: settingsHeaderShown('settings/developers'),
            title: t('developerApps.title'),
          }}
        />
        <Stack.Screen
          name="settings/connected-apps"
          options={{
            headerShown: settingsHeaderShown('settings/connected-apps'),
            title: t('connectedApps.title'),
          }}
        />
        <Stack.Screen
          name="inbox/email-receipts"
          options={{
            headerShown: true,
            title: t('emailReceipts.inboxTitle'),
          }}
        />
        <Stack.Screen
          name="inbox/email-receipt"
          options={{
            headerShown: true,
            title: t('emailReceipts.confirmTitle'),
          }}
        />
        <Stack.Screen
          name="settings/wise-import"
          options={{
            headerShown: true,
            title: t('wiseImport.title'),
          }}
        />
        <Stack.Screen
          name="settings/import/index"
          options={{
            headerShown: true,
            title: t('bankImport.title'),
          }}
        />
        <Stack.Screen
          name="settings/import/preview"
          options={{
            headerShown: true,
            title: t('bankImport.title'),
          }}
        />
        <Stack.Screen
          name="settings/import/mapper"
          options={{
            headerShown: true,
            title: t('bankImport.mapperTitle'),
          }}
        />
        <Stack.Screen
          name="settings/import/ai-consent"
          options={{
            headerShown: true,
            title: t('bankImport.aiConsentTitle'),
          }}
        />
        <Stack.Screen
          name="settings/import/report"
          options={{
            headerShown: true,
            title: t('importReport.title'),
          }}
        />
        <Stack.Screen
          name="settings/import/request-bank"
          options={{
            headerShown: true,
            title: t('bankImport.requestTitle'),
          }}
        />
        <Stack.Screen
          name="settings/auto-capture"
          options={{
            headerShown: true,
            title: t('autoCapture.title'),
          }}
        />
        <Stack.Screen
          name="settings/categories"
          options={{
            headerShown: settingsHeaderShown('settings/categories'),
            title: t('settingsNav.categories'),
          }}
        />
        <Stack.Screen
          name="settings/merchants"
          options={{
            headerShown: settingsHeaderShown('settings/merchants'),
            title: t('settingsNav.merchants'),
          }}
        />
        <Stack.Screen
          name="settings/products"
          options={{
            headerShown: settingsHeaderShown('settings/products'),
            title: t('settingsNav.products'),
          }}
        />
        <Stack.Screen
          name="settings/children"
          options={{
            headerShown: settingsHeaderShown('settings/children'),
            title: t('children.title'),
          }}
        />
        <Stack.Screen
          name="settings/vehicles"
          options={{
            headerShown: settingsHeaderShown('settings/vehicles'),
            title: t('vehicles.title'),
          }}
        />
        <Stack.Screen
          name="settings/pets"
          options={{
            headerShown: settingsHeaderShown('settings/pets'),
            title: t('pets.title'),
          }}
        />
        <Stack.Screen
          name="settings/reference"
          options={{
            headerShown: true,
            title: t('settingsNav.referenceData'),
          }}
        />
        <Stack.Screen
          name="price-history/community"
          options={{
            headerShown: true,
            title: t('communityPrices.screenTitle'),
          }}
        />
        <Stack.Screen
          name="settings/change-email"
          options={{
            headerShown: true,
            title: t('settings.changeEmail.title'),
          }}
        />
        <Stack.Screen
          name="help/index"
          options={{
            headerShown: true,
            title: t('help.title'),
          }}
        />
        <Stack.Screen
          name="support"
          options={{
            headerShown: true,
            title: t('support.title'),
          }}
        />
        <Stack.Screen
          name="whats-new"
          options={{
            headerShown: true,
            title: t('whatsNew.title'),
          }}
        />
        <Stack.Screen
          name="help/[id]"
          options={{
            headerShown: true,
            title: t('help.articleTitle'),
          }}
        />
        <Stack.Screen
          name="reports"
          options={{
            headerShown: true,
            title: t('reports.title'),
          }}
        />
        <Stack.Screen
          name="analytics/drill-down"
          options={{
            headerShown: true,
            title: t('drillDown.title'),
          }}
        />
        <Stack.Screen
          name="story"
          options={{
            headerShown: true,
            title: t('story.title'),
          }}
        />
        <Stack.Screen
          name="wrapped/index"
          options={{
            headerShown: false,
            presentation: 'fullScreenModal',
            animation: 'fade',
          }}
        />
        <Stack.Screen
          name="income/new"
          options={{
            presentation: 'modal',
            headerShown: true,
            title: t('nav.newIncome'),
          }}
        />
        <Stack.Screen
          name="income/voice"
          options={{
            presentation: 'modal',
            headerShown: true,
            title: t('incomeVoice.title'),
            headerRight: () => <AiUsageBadge />,
          }}
        />
        <Stack.Screen
          name="income/receipt"
          options={{
            presentation: 'modal',
            headerShown: false,
            title: t('incomeReceipt.title'),
          }}
        />
        <Stack.Screen
          name="income/[id]"
          options={{
            headerShown: true,
            title: t('nav.incomeDetails'),
          }}
        />
        <Stack.Screen
          name="income/categorize"
          options={{
            headerShown: true,
            title: t('categorize.titleIncome'),
          }}
        />
        <Stack.Screen
          name="projects/index"
          options={{
            headerShown: settingsHeaderShown('/projects'),
            title: t('projects.title'),
          }}
        />
        <Stack.Screen
          name="projects/new"
          options={{
            presentation: 'modal',
            headerShown: true,
            title: t('projects.createProject'),
          }}
        />
        <Stack.Screen
          name="projects/[id]"
          options={{
            headerShown: true,
            title: t('projects.title'),
          }}
        />
        <Stack.Screen
          name="tags/manage"
          options={{
            headerShown: settingsHeaderShown('tags/manage'),
            title: t('tags.title'),
          }}
        />
        <Stack.Screen
          name="shopping-list/index"
          options={{
            headerShown: true,
            title: t('shoppingList.title'),
          }}
        />
        <Stack.Screen
          name="leaflets/index"
          options={{
            headerShown: true,
            title: t('leaflets.title'),
          }}
        />
        <Stack.Screen
          name="shopping-list/compare"
          options={{
            headerShown: true,
            title: t('shoppingList.compareTitle'),
          }}
        />
        <Stack.Screen
          name="shopping-list/map"
          options={{
            headerShown: true,
            title: t('shoppingList.mapTitle'),
          }}
        />
        <Stack.Screen
          name="investment/index"
          options={{
            headerShown: true,
            title: t('nav.investmentDashboard'),
          }}
        />
        <Stack.Screen
          name="investment/search"
          options={{
            presentation: 'modal',
            headerShown: true,
            title: t('nav.assetSearch'),
          }}
        />
        <Stack.Screen
          name="investment/[holdingId]"
          options={{
            headerShown: true,
            title: t('nav.assetDetails'),
          }}
        />
        <Stack.Screen
          name="investment/transaction"
          options={{
            presentation: 'modal',
            headerShown: true,
            title: t('nav.investmentTransaction'),
          }}
        />
        <Stack.Screen
          name="investment/analytics"
          options={{
            headerShown: true,
            title: t('nav.investmentAnalytics'),
          }}
        />
        <Stack.Screen
          name="debts/index"
          options={{
            headerShown: true,
            title: t('debt.debtsAndLoans'),
          }}
        />
        <Stack.Screen
          name="installments/new"
          options={{
            headerShown: true,
            title: t('installments.newTitle'),
          }}
        />
        <Stack.Screen
          name="installments/[id]"
          options={{
            headerShown: true,
            title: t('installments.detailTitle'),
          }}
        />
        <Stack.Screen
          name="goals/index"
          options={{
            headerShown: true,
            title: t('goals.title'),
          }}
        />
        <Stack.Screen
          name="goals/new"
          options={{
            presentation: 'modal',
            headerShown: true,
            title: t('goals.create'),
          }}
        />
        <Stack.Screen
          name="goals/[id]"
          options={{
            headerShown: true,
            title: t('goals.title'),
          }}
        />
        <Stack.Screen
          name="fat-finder"
          options={{
            headerShown: true,
            title: t('fatFinder.title'),
          }}
        />
        <Stack.Screen
          name="purchase-requests/index"
          options={{
            headerShown: true,
            title: t('purchaseRequests.title'),
          }}
        />
        <Stack.Screen
          name="close-out/index"
          options={{
            headerShown: true,
            title: t('closeOut.title'),
          }}
        />
        <Stack.Screen
          name="inflation-shield/index"
          options={{
            headerShown: true,
            title: t('inflationShield.title'),
          }}
        />
        <Stack.Screen
          name="real-salary/index"
          options={{
            headerShown: true,
            title: t('realSalary.title'),
          }}
        />
        <Stack.Screen
          name="children/index"
          options={{
            headerShown: true,
            title: t('children.title'),
          }}
        />
        <Stack.Screen
          name="children/[id]"
          options={{
            headerShown: true,
            title: t('childCosts.screenTitle'),
          }}
        />
        <Stack.Screen
          name="utilities/index"
          options={{
            headerShown: true,
            title: t('utilities.title'),
          }}
        />
        <Stack.Screen
          name="vehicles/[id]"
          options={{
            headerShown: true,
            title: t('vehicles.detailTitle'),
          }}
        />
        <Stack.Screen
          name="pets/[id]"
          options={{
            headerShown: true,
            title: t('pets.detailTitle'),
          }}
        />
        <Stack.Screen
          name="real-salary/setup"
          options={{
            headerShown: true,
            title: t('realSalary.setup.title'),
          }}
        />
        <Stack.Screen
          name="real-salary/settings"
          options={{
            headerShown: true,
            title: t('realSalary.config.title'),
          }}
        />
        <Stack.Screen
          name="purchase-requests/new"
          options={{
            presentation: 'modal',
            headerShown: true,
            title: t('purchaseRequests.new'),
          }}
        />
        <Stack.Screen
          name="purchase-requests/[id]"
          options={{
            headerShown: true,
            title: t('purchaseRequests.title'),
          }}
        />
        <Stack.Screen
          name="receipts/index"
          options={{
            headerShown: true,
            title: t('receiptVault.title'),
          }}
        />
        <Stack.Screen
          name="loans/index"
          options={{
            headerShown: true,
            title: t('loans.title'),
          }}
        />
        <Stack.Screen
          name="loans/new"
          options={{
            presentation: 'modal',
            headerShown: true,
            title: t('loans.addTitle'),
          }}
        />
        <Stack.Screen
          name="loans/[id]"
          options={{
            headerShown: true,
            title: t('loans.title'),
          }}
        />
        <Stack.Screen
          name="insurance/index"
          options={{
            headerShown: true,
            title: t('insurance.title'),
          }}
        />
        <Stack.Screen
          name="subscriptions/index"
          options={{
            headerShown: true,
            title: t('subscriptionManager.title'),
          }}
        />
        <Stack.Screen
          name="subscriptions/new"
          options={{
            presentation: 'modal',
            headerShown: true,
            title: t('subscriptionManager.addTitle'),
          }}
        />
        <Stack.Screen
          name="subscriptions/[id]"
          options={{
            headerShown: true,
            title: t('subscriptionManager.editTitle'),
          }}
        />
        <Stack.Screen
          name="groups/index"
          options={{
            headerShown: true,
            title: t('groups.title'),
          }}
        />
        <Stack.Screen
          name="groups/new"
          options={{
            headerShown: true,
            title: t('groups.newTitle'),
          }}
        />
        <Stack.Screen
          name="groups/[id]/index"
          options={{
            headerShown: true,
            title: t('groups.detailTitle'),
          }}
        />
        <Stack.Screen
          name="groups/[id]/expense"
          options={{
            headerShown: true,
            title: t('groups.expenseAddTitle'),
          }}
        />
        <Stack.Screen
          name="groups/[id]/settle"
          options={{
            headerShown: true,
            title: t('groups.settleTitle'),
          }}
        />
        <Stack.Screen
          name="groups/[id]/claims"
          options={{
            headerShown: true,
            title: t('groups.claimsTitle'),
          }}
        />
        <Stack.Screen
          name="groups/[id]/members"
          options={{
            headerShown: true,
            title: t('groups.membersTitle'),
          }}
        />
        <Stack.Screen
          name="groups/[id]/budget-links"
          options={{
            headerShown: true,
            title: t('groupBudget.linksTitle'),
          }}
        />
        <Stack.Screen
          name="groups/join"
          options={{
            headerShown: true,
            title: t('groups.joinTitle'),
          }}
        />
        <Stack.Screen
          name="groups/link"
          options={{
            headerShown: true,
            title: t('groups.linkTitle'),
          }}
        />
        <Stack.Screen
          name="alerts/index"
          options={{
            headerShown: true,
            title: t('alerts.title'),
          }}
        />
        <Stack.Screen
          name="alerts/muted"
          options={{
            headerShown: true,
            title: t('alerts.mutedTitle'),
          }}
        />
        <Stack.Screen
          name="all-accounts/index"
          options={{
            headerShown: true,
            title: t('allAccounts.title'),
          }}
        />
        <Stack.Screen
          name="all-accounts/group/[id]"
          options={{
            headerShown: true,
            title: t('allAccounts.groups.title'),
          }}
        />
        <Stack.Screen
          name="net-worth"
          options={{
            headerShown: true,
            title: t('netWorth.title'),
          }}
        />
        <Stack.Screen
          name="wishlist"
          options={{
            headerShown: true,
            title: t('wishlist.title'),
          }}
        />
        <Stack.Screen
          name="features"
          options={{
            headerShown: true,
            title: t('featureCatalog.title'),
          }}
        />
        <Stack.Screen
          name="scenario-simulator"
          options={{
            headerShown: true,
            title: t('scenarioSimulator.title'),
          }}
        />
        <Stack.Screen
          name="transaction-comments"
          options={{
            headerShown: true,
            title: t('transactionComments.title'),
            headerBackTitle: '',
          }}
        />
        <Stack.Screen
          name="family-feed/index"
          options={{
            headerShown: true,
            title: t('familyFeed.title'),
            headerBackTitle: '',
          }}
        />
        </Stack>
      </WebShell>
      <UpdatePrompt />
      <WhatsNewSpotlight gateOpen={coldStartGateReady} />
      <FasterCaptureSuggestion />
      <UpgradeGate />
      <AlertDialogHost />
      <StatusBar style={theme.isDark ? 'light' : 'dark'} />
    </>
  );
}

export default function RootLayout() {
  return (
    <ErrorBoundary>
      <GestureHandlerRootView style={{ flex: 1 }}>
        <ThemeProvider>
          <SafeAreaProvider>
            <QueryClientProvider client={queryClient}>
              <DatabaseProvider>
                <RootNavigator />
              </DatabaseProvider>
            </QueryClientProvider>
          </SafeAreaProvider>
        </ThemeProvider>
      </GestureHandlerRootView>
    </ErrorBoundary>
  );
}
