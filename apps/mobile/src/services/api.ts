import { httpClient } from './http-client';
import { authApi } from './auth.api';
import { usersApi } from './users.api';
import { expensesApi } from './expenses.api';
import { incomesApi } from './incomes.api';
import { budgetsApi } from './budgets.api';
import { categoriesApi } from './categories.api';
import { analyticsApi } from './analytics.api';
import { aiApi } from './ai.api';
import { accountsApi } from './accounts.api';
import { walletApi } from './wallet.api';
import { investmentsApi } from './investments.api';
import { encryptionApi } from './encryption.api';
import { reportsApi } from './reports.api';
import { subscriptionsApi } from './subscriptions.api';
import { importBankApi } from './import-bank.api';
import { userSubscriptionsApi } from './userSubscriptions.api';
import { loansApi } from './loans.api';
import { alertsApi } from './alerts.api';
import { notificationHistoryApi } from './notificationHistory.api';
import { merchantRulesApi } from './merchantRules.api';
import { purchaseRequestsApi } from './purchase-requests.api';
import { familyFeedApi } from './family-feed.api';
import { tripApi } from './trip.api';
import { priceHistoryApi } from './priceHistory.api';
import { shoppingListsApi } from './shoppingLists.api';
import { leafletsApi } from './leaflets.api';
import { communityPricesApi } from './community-prices.api';
import { receiptSplitApi } from './receiptSplit.api';
import { realSalaryApi } from './realSalary.api';
import { groupsApi } from './groups.api';
import { inboundMailApi } from './inboundMail.api';
import { developerAppsApi } from './developerApps.api';
import { childrenApi } from './children.api';
import { vehiclesApi } from './vehicles.api';
import { utilitiesApi } from './utilities.api';
import { petsApi } from './pets.api';
import { clientErrorsApi } from './clientErrors.api';
import { allAccountsApi } from './allAccounts.api';
import { cardCyclesApi } from './cardCycles.api';
import { merchantCapsApi } from './merchantCaps.api';
import { chartsApi } from './charts.api';
import { installmentsApi } from './installments.api';
import { wishlistApi } from './wishlist.api';
import { transactionCommentsApi } from './transactionComments.api';

export const api = {
  setAccountIdGetter: (getter: () => string | null) => httpClient.setAccountIdGetter(getter),
  setLogoutHandler: (handler: () => void) => httpClient.setLogoutHandler(handler),
  setAccountDeletedHandler: (handler: () => void) => httpClient.setAccountDeletedHandler(handler),
  ...authApi,
  ...usersApi,
  ...expensesApi,
  ...incomesApi,
  ...budgetsApi,
  ...categoriesApi,
  ...analyticsApi,
  ...realSalaryApi,
  ...aiApi,
  ...accountsApi,
  ...walletApi,
  ...investmentsApi,
  ...encryptionApi,
  ...reportsApi,
  ...subscriptionsApi,
  ...importBankApi,
  ...userSubscriptionsApi,
  ...loansApi,
  ...alertsApi,
  ...notificationHistoryApi,
  ...merchantRulesApi,
  ...purchaseRequestsApi,
  ...familyFeedApi,
  ...tripApi,
  ...priceHistoryApi,
  ...shoppingListsApi,
  ...leafletsApi,
  ...communityPricesApi,
  ...receiptSplitApi,
  ...groupsApi,
  ...inboundMailApi,
  ...developerAppsApi,
  ...childrenApi,
  ...vehiclesApi,
  ...utilitiesApi,
  ...petsApi,
  ...clientErrorsApi,
  ...allAccountsApi,
  ...cardCyclesApi,
  ...merchantCapsApi,
  ...chartsApi,
  ...installmentsApi,
  ...wishlistApi,
  ...transactionCommentsApi,
};

/**
 * The OAuth consent calls stay namespaced (`oauthApi.preview`/`approve`) rather than spread into
 * `api`: their method names are too generic to share one flat object with every other domain.
 */
export { oauthApi } from './oauth.api';

/** Namespaced for the same reason: `send`/`markRead` are too generic for the flat `api`. */
export { supportApi } from './support.api';

export function getApiBaseUrl(): string {
  return httpClient.baseUrl;
}
