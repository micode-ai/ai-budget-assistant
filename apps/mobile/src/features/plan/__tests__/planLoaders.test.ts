let mockOS = 'ios';
jest.mock('react-native', () => ({ Platform: { get OS() { return mockOS; } } }));
jest.mock('@/stores/hydrateTransactions', () => ({ hydrateTransactions: jest.fn(() => Promise.resolve()) }));
const mockLoadDebts = jest.fn(() => Promise.resolve());
const mockLoadBudgets = jest.fn(() => Promise.resolve());
jest.mock('@/stores/debtStore', () => ({ useDebtStore: { getState: () => ({ loadDebts: mockLoadDebts }) } }));
jest.mock('@/stores/budgetStore', () => ({ useBudgetStore: { getState: () => ({ loadBudgets: mockLoadBudgets }) } }));
jest.mock('@/stores/accountStore', () => ({ useAccountStore: { getState: () => ({ currentAccountId: 'a' }) } }));
jest.mock('@/stores/goalStore', () => ({ useGoalStore: { getState: () => ({}) } }));
jest.mock('@/stores/installmentStore', () => ({ useInstallmentStore: { getState: () => ({}) } }));
jest.mock('@/stores/userSubscriptionStore', () => ({ useUserSubscriptionStore: { getState: () => ({}) } }));
jest.mock('@/stores/wishlistStore', () => ({ useWishlistStore: { getState: () => ({}) } }));
jest.mock('@/stores/authStore', () => ({ useAuthStore: { getState: () => ({ user: null }) } }));
jest.mock('@/stores/groupStore', () => ({ useGroupStore: { getState: () => ({}) } }));
jest.mock('@/stores/shoppingListStore', () => ({ useShoppingListStore: { getState: () => ({}) } }));
jest.mock('@/stores/purchaseRequestStore', () => ({ usePurchaseRequestStore: { getState: () => ({}) } }));

import { hydrateTransactions } from '@/stores/hydrateTransactions';
import { PLAN_LOADERS } from '../usePlanData';

const hydrate = hydrateTransactions as unknown as jest.Mock;

describe('Plan loaders and the transaction pull', () => {
  beforeEach(() => {
    hydrate.mockReset();
    hydrate.mockImplementation(() => Promise.resolve());
    mockLoadDebts.mockClear();
    mockLoadBudgets.mockClear();
  });

  // Catches: native debts/budgets waiting on a server pull with no timeout, then flipping to retry.
  it.each(['debts', 'budgets'] as const)('native %s loads from SQLite without awaiting the pull', async (key) => {
    mockOS = 'android';
    hydrate.mockImplementationOnce(() => new Promise(() => {}));
    await PLAN_LOADERS[key]();
    expect(hydrate).not.toHaveBeenCalled();
    expect(key === 'debts' ? mockLoadDebts : mockLoadBudgets).toHaveBeenCalled();
  });

  // Catches: web deriving debts/budget progress before the transaction pull landed (retry flash).
  it.each(['debts', 'budgets'] as const)('web %s awaits the (unforced) pull first', async (key) => {
    mockOS = 'web';
    const order: string[] = [];
    hydrate.mockImplementationOnce(async () => { order.push('hydrate'); });
    (key === 'debts' ? mockLoadDebts : mockLoadBudgets).mockImplementationOnce(async () => { order.push('load'); });
    await PLAN_LOADERS[key]();
    expect(order).toEqual(['hydrate', 'load']);
    expect(hydrate).toHaveBeenCalledWith();
  });
});
