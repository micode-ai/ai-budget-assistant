import type { NativeStackNavigationOptions } from '@react-navigation/native-stack';
import { isShellHostedSettingsRoute } from '@/features/settings/settingsRegistry';

/**
 * Header options for every screen of the root stack. A new route file under
 * `app/` gets a row here (`__tests__/routes.test.ts` fails until it does).
 */
export interface AppRoute {
  /** expo-router screen name: the file path under `app/`, without extension. */
  name: string;
  /** i18n key of the header title; `null` draws a header with an empty title. */
  titleKey?: string | null;
  /**
   * `shown` (default) draws the stack header.
   *
   * `settings` is for a settings screen the desktop shell may host in its right
   * pane: there the shell's left pane already says where you are, and a back
   * arrow would leave settings entirely. `settingsRegistry` decides, so a route
   * it still lists as a `link` keeps its header. Native and narrow web are
   * unaffected.
   *
   * `phone-only` is hidden on desktop web regardless of the registry:
   * `/settings` IS the shell there, not something hosted inside it.
   */
  header?: 'shown' | 'hidden' | 'settings' | 'phone-only';
  modal?: boolean;
  /** The layout adds the AI usage badge as `headerRight`. */
  aiUsageBadge?: boolean;
  options?: NativeStackNavigationOptions;
}

/** Order is the navigator's route order: keep `(auth)` and `(tabs)` first. */
export const APP_ROUTES: readonly AppRoute[] = [
  { name: '(auth)', header: 'hidden' },
  { name: '(tabs)', header: 'hidden' },
  { name: 'expense/new', titleKey: 'nav.newExpense', modal: true },
  { name: 'expense/location', titleKey: 'location.pickerTitle', modal: true },
  { name: 'expense/voice', titleKey: 'voice.title', modal: true, aiUsageBadge: true },
  { name: 'expense/receipt', titleKey: 'receipt.title', modal: true, header: 'hidden' },
  { name: 'expense/[id]', titleKey: 'nav.expenseDetails' },
  { name: 'merchant/[name]', titleKey: 'merchantDetail.title' },
  { name: 'expense/merge', titleKey: 'expenses.merge.title' },
  { name: 'expense/categorize', titleKey: 'categorize.title' },
  { name: 'expense/split', titleKey: 'receiptSplit.title' },
  { name: 'budgets/index', titleKey: 'plan.allBudgets' },
  { name: 'budget/new', titleKey: 'nav.newBudget', modal: true },
  { name: 'budget/[id]', titleKey: 'nav.budgetDetails' },
  { name: 'account/list', titleKey: 'nav.accounts', header: 'settings' },
  { name: 'account/create', titleKey: 'nav.createAccount', modal: true },
  { name: 'trip/new', titleKey: 'trip.createTrip', modal: true },
  { name: 'trip/[id]/settle-up', titleKey: 'trip.settleUp' },
  { name: 'trip/payment-settings', titleKey: 'trip.paymentSettingsTitle' },
  { name: 'account/[id]', titleKey: 'nav.accountSettings' },
  { name: 'account/invite', titleKey: 'nav.inviteMember', modal: true },
  { name: 'account/join', titleKey: 'nav.joinAccount', modal: true },
  { name: 'wallet/index', titleKey: 'wallet.title' },
  { name: 'wallet/set-balance', titleKey: 'wallet.setInitialBalance', modal: true },
  { name: 'wallet/exchange/index', titleKey: 'exchange.title', modal: true },
  { name: 'wallet/exchange/[id]', titleKey: 'exchange.editTitle' },
  { name: 'wallet/transfer', titleKey: 'transfer.title', modal: true },
  { name: 'wallet/transfers', titleKey: 'transfer.allTransfers' },
  { name: 'wallet/[id]', titleKey: 'transfer.title' },
  { name: 'wallet/exchanges', titleKey: 'exchange.allExchanges' },
  { name: 'wallet/rate-alerts', titleKey: 'exchange.rateAlerts' },
  { name: 'calendar/index', titleKey: 'calendar.title' },
  { name: 'converter', titleKey: 'converter.title', modal: true },
  { name: 'welcome', titleKey: null, options: { headerBackVisible: false, gestureEnabled: false } },
  { name: 'get-started', header: 'hidden', options: { gestureEnabled: false } },
  { name: 'authorize', titleKey: 'oauthConsent.title' },
  { name: 'subscription', titleKey: 'subscription.title' },
  { name: 'admin', titleKey: 'nav.adminPanel' },
  { name: 'settings/index', titleKey: 'nav.settings', header: 'phone-only' },
  { name: 'settings/profile', titleKey: 'settingsNav.profile', header: 'settings' },
  { name: 'settings/appearance', titleKey: 'settingsNav.appearance', header: 'settings' },
  { name: 'settings/ai', titleKey: 'settingsNav.ai', header: 'settings' },
  { name: 'settings/widgets', titleKey: 'settingsNav.widgets', header: 'settings' },
  { name: 'settings/notifications', titleKey: 'settingsNav.notifications', header: 'settings' },
  { name: 'settings/security', titleKey: 'settingsNav.security', header: 'settings' },
  { name: 'settings/data', titleKey: 'settingsNav.data', header: 'settings' },
  { name: 'settings/about', titleKey: 'settingsNav.about', header: 'settings' },
  { name: 'settings/ai-usage-details', titleKey: 'aiUsage.totalUsed' },
  { name: 'settings/bots', titleKey: 'settings.bots.title', header: 'settings' },
  { name: 'settings/email-receipts', titleKey: 'emailReceipts.title', header: 'settings' },
  { name: 'settings/developers', titleKey: 'developerApps.title', header: 'settings' },
  { name: 'settings/connected-apps', titleKey: 'connectedApps.title', header: 'settings' },
  { name: 'inbox/email-receipts', titleKey: 'emailReceipts.inboxTitle' },
  { name: 'inbox/email-receipt', titleKey: 'emailReceipts.confirmTitle' },
  { name: 'settings/wise-import', titleKey: 'wiseImport.title' },
  { name: 'settings/import/index', titleKey: 'bankImport.title' },
  { name: 'settings/import/preview', titleKey: 'bankImport.title' },
  { name: 'settings/import/mapper', titleKey: 'bankImport.mapperTitle' },
  { name: 'settings/import/ai-consent', titleKey: 'bankImport.aiConsentTitle' },
  { name: 'settings/import/report', titleKey: 'importReport.title' },
  { name: 'settings/import/request-bank', titleKey: 'bankImport.requestTitle' },
  { name: 'settings/auto-capture', titleKey: 'autoCapture.title' },
  { name: 'settings/categories', titleKey: 'settingsNav.categories', header: 'settings' },
  { name: 'settings/merchants', titleKey: 'settingsNav.merchants', header: 'settings' },
  { name: 'settings/products', titleKey: 'settingsNav.products', header: 'settings' },
  { name: 'settings/children', titleKey: 'children.title', header: 'settings' },
  { name: 'settings/vehicles', titleKey: 'vehicles.title', header: 'settings' },
  { name: 'settings/pets', titleKey: 'pets.title', header: 'settings' },
  { name: 'settings/reference', titleKey: 'settingsNav.referenceData' },
  { name: 'price-history/community', titleKey: 'communityPrices.screenTitle' },
  { name: 'settings/change-email', titleKey: 'settings.changeEmail.title' },
  { name: 'help/index', titleKey: 'help.title' },
  { name: 'support', titleKey: 'support.title' },
  { name: 'whats-new', titleKey: 'whatsNew.title' },
  { name: 'help/[id]', titleKey: 'help.articleTitle' },
  { name: 'reports', titleKey: 'reports.title' },
  { name: 'analytics/drill-down', titleKey: 'drillDown.title' },
  { name: 'story', titleKey: 'story.title' },
  { name: 'wrapped/index', header: 'hidden', options: { animation: 'fade', presentation: 'fullScreenModal' } },
  { name: 'income/new', titleKey: 'nav.newIncome', modal: true },
  { name: 'income/voice', titleKey: 'incomeVoice.title', modal: true, aiUsageBadge: true },
  { name: 'income/receipt', titleKey: 'incomeReceipt.title', modal: true, header: 'hidden' },
  { name: 'income/[id]', titleKey: 'nav.incomeDetails' },
  { name: 'income/categorize', titleKey: 'categorize.titleIncome' },
  { name: 'projects/index', titleKey: 'projects.title', header: 'settings' },
  { name: 'projects/new', titleKey: 'projects.createProject', modal: true },
  { name: 'projects/[id]', titleKey: 'projects.title' },
  { name: 'tags/manage', titleKey: 'tags.title', header: 'settings' },
  { name: 'shopping-list/index', titleKey: 'shoppingList.title' },
  { name: 'leaflets/index', titleKey: 'leaflets.title' },
  { name: 'attach/index', titleKey: 'attachShared.title' },
  { name: 'shopping-list/compare', titleKey: 'shoppingList.compareTitle' },
  { name: 'shopping-list/map', titleKey: 'shoppingList.mapTitle' },
  { name: 'investment/index', titleKey: 'nav.investmentDashboard' },
  { name: 'investment/search', titleKey: 'nav.assetSearch', modal: true },
  { name: 'investment/[holdingId]', titleKey: 'nav.assetDetails' },
  { name: 'investment/transaction', titleKey: 'nav.investmentTransaction', modal: true },
  { name: 'investment/analytics', titleKey: 'nav.investmentAnalytics' },
  { name: 'debts/index', titleKey: 'debt.debtsAndLoans' },
  { name: 'installments/new', titleKey: 'installments.newTitle' },
  { name: 'installments/[id]', titleKey: 'installments.detailTitle' },
  { name: 'goals/index', titleKey: 'goals.title' },
  { name: 'goals/new', titleKey: 'goals.create', modal: true },
  { name: 'goals/[id]', titleKey: 'goals.title' },
  { name: 'fat-finder', titleKey: 'fatFinder.title' },
  { name: 'purchase-requests/index', titleKey: 'purchaseRequests.title' },
  { name: 'close-out/index', titleKey: 'closeOut.title' },
  { name: 'inflation-shield/index', titleKey: 'inflationShield.title' },
  { name: 'real-salary/index', titleKey: 'realSalary.title' },
  { name: 'children/index', titleKey: 'children.title' },
  { name: 'children/[id]', titleKey: 'childCosts.screenTitle' },
  { name: 'utilities/index', titleKey: 'utilities.title' },
  { name: 'vehicles/[id]', titleKey: 'vehicles.detailTitle' },
  { name: 'pets/[id]', titleKey: 'pets.detailTitle' },
  { name: 'real-salary/setup', titleKey: 'realSalary.setup.title' },
  { name: 'real-salary/settings', titleKey: 'realSalary.config.title' },
  { name: 'purchase-requests/new', titleKey: 'purchaseRequests.new', modal: true },
  { name: 'purchase-requests/[id]', titleKey: 'purchaseRequests.title' },
  { name: 'receipts/index', titleKey: 'receiptVault.title' },
  { name: 'loans/index', titleKey: 'loans.title' },
  { name: 'loans/new', titleKey: 'loans.addTitle', modal: true },
  { name: 'loans/[id]', titleKey: 'loans.title' },
  { name: 'insurance/index', titleKey: 'insurance.title' },
  { name: 'subscriptions/index', titleKey: 'subscriptionManager.title' },
  { name: 'subscriptions/new', titleKey: 'subscriptionManager.addTitle', modal: true },
  { name: 'subscriptions/[id]', titleKey: 'subscriptionManager.editTitle' },
  { name: 'groups/index', titleKey: 'groups.title' },
  { name: 'groups/new', titleKey: 'groups.newTitle' },
  { name: 'groups/[id]/index', titleKey: 'groups.detailTitle' },
  { name: 'groups/[id]/expense', titleKey: 'groups.expenseAddTitle' },
  { name: 'groups/[id]/settle', titleKey: 'groups.settleTitle' },
  { name: 'groups/[id]/claims', titleKey: 'groups.claimsTitle' },
  { name: 'groups/[id]/members', titleKey: 'groups.membersTitle' },
  { name: 'groups/[id]/budget-links', titleKey: 'groupBudget.linksTitle' },
  { name: 'groups/join', titleKey: 'groups.joinTitle' },
  { name: 'groups/link', titleKey: 'groups.linkTitle' },
  { name: 'alerts/index', titleKey: 'alerts.title' },
  { name: 'alerts/muted', titleKey: 'alerts.mutedTitle' },
  { name: 'all-accounts/index', titleKey: 'allAccounts.title' },
  { name: 'all-accounts/group/[id]', titleKey: 'allAccounts.groups.title' },
  { name: 'net-worth', titleKey: 'netWorth.title' },
  { name: 'wishlist', titleKey: 'wishlist.title' },
  { name: 'features', titleKey: 'featureCatalog.title' },
  { name: 'scenario-simulator', titleKey: 'scenarioSimulator.title' },
  { name: 'transaction-comments', titleKey: 'transactionComments.title', options: { headerBackTitle: '' } },
  { name: 'family-feed/index', titleKey: 'familyFeed.title', options: { headerBackTitle: '' } },
];

/**
 * Route files that deliberately have no row: they redirect, show a spinner, or
 * draw their own header.
 */
export const ROUTES_WITHOUT_ENTRY: readonly string[] = [
  'achievements', // draws its own header
  'index', // redirect only
  'oauth', // spinner while the OAuth redirect is handled
  'referral', // sets its own <Stack.Screen options>
];

export function getRouteOptions(
  route: AppRoute,
  { t, isDesktopWeb }: { t: (key: string) => string; isDesktopWeb: boolean },
): NativeStackNavigationOptions {
  const { header = 'shown', titleKey } = route;
  const headerShown =
    header === 'shown' ||
    (header === 'phone-only' && !isDesktopWeb) ||
    (header === 'settings' &&
      // The registry knows `/projects`, not `projects/index`.
      !(isDesktopWeb && isShellHostedSettingsRoute(route.name.replace(/\/index$/, ''))));

  return {
    ...route.options,
    headerShown,
    ...(titleKey !== undefined && { title: titleKey === null ? '' : t(titleKey) }),
    ...(route.modal && { presentation: 'modal' as const }),
  };
}
