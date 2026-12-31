/** A receipt saved while the bank push is still being prepared must win over it (ABA-1119). */
const mockStore = { expenses: [] as any[], addExpense: jest.fn() };
const mockLocation = jest.fn();
const mockStored = jest.fn();
let mockHandler: (p: any) => Promise<void>;

const mockAppState = { currentState: 'active' };
const mockConfirm = jest.fn();
jest.mock('react-native', () => ({ Platform: { OS: 'android' }, AppState: { get currentState() { return mockAppState.currentState; } } }));
jest.mock('../confirmCapture', () => ({ confirmCapture: (e: any) => mockConfirm(e) }));
jest.mock('@/services/notificationCapture', () => ({
  addBankNotificationListener: (h: any) => {
    mockHandler = h;
    return () => undefined;
  },
}));
jest.mock('../../notificationParser', () => ({
  parseNotification: () => ({
    amount: 361.03, merchant: 'Biedronka', currencyCode: 'PLN', occurredAt: new Date('2026-12-30T19:13:40Z'),
  }),
}));
jest.mock('@/features/expenses/paymentMethod', () => ({ paymentFromCapturedText: () => ({}) }));
jest.mock('@/stores/expenseStore', () => ({ useExpenseStore: { getState: () => mockStore } }));
jest.mock('@/stores/accountStore', () => ({ useAccountStore: { getState: () => ({ currentAccountId: 'acc' }) } }));
jest.mock('@/stores/categoryStore', () => ({ useCategoryStore: { getState: () => ({}) } }));
jest.mock('@/stores/merchantRulesStore', () => ({
  useMerchantRulesStore: { getState: () => ({ isLoaded: true, getRuleForMerchant: () => null }) },
}));
jest.mock('@/stores/authStore', () => ({ useAuthStore: { getState: () => ({ user: { id: 'u' } }) } }));
jest.mock('../dedup', () => ({ sha256SimpleHex: async () => 'hash' }));
jest.mock('@/i18n', () => ({ __esModule: true, default: { t: (k: string) => k } }));
jest.mock('@/services/locationCapture', () => ({ captureCurrentLocation: () => mockLocation() }));
jest.mock('@/db/expenseRepository', () => ({
  hasExpenseWithExternalRef: async () => false,
  getExpensesForContentMatch: () => mockStored(),
}));

import { subscribeToCapture } from '../captureService';

const receipt = { amount: 361.03, currencyCode: 'PLN', date: new Date('2026-12-30T00:00:00Z'), merchant: 'Biedronka' };
const send = () => mockHandler({ packageName: 'bank', title: '', text: '', postedAt: 0 });

beforeAll(() => subscribeToCapture());
beforeEach(() => {
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  mockStore.expenses = [];
  mockAppState.currentState = 'active';
  mockConfirm.mockReset();
  mockStore.addExpense.mockReset().mockResolvedValue({ id: 'new' });
  mockLocation.mockReset().mockResolvedValue(null);
  mockStored.mockReset().mockResolvedValue([]);
});

it('records the push when nothing matches', async () => {
  await send();
  expect(mockStore.addExpense).toHaveBeenCalledTimes(1);
  expect(mockConfirm).toHaveBeenCalledWith({ id: 'new' });
});

it('does not wait for a location in the background', async () => {
  mockAppState.currentState = 'background';
  mockLocation.mockReturnValue(new Promise(() => undefined));
  await send();
  expect(mockStore.addExpense).toHaveBeenCalledTimes(1);
});

it('drops the push when the receipt was saved during the GPS fix', async () => {
  mockLocation.mockImplementation(async () => {
    mockStore.expenses = [receipt];
    return null;
  });
  await send();
  expect(mockStore.addExpense).not.toHaveBeenCalled();
});

it('drops the push when only SQLite holds the receipt', async () => {
  mockStored.mockResolvedValue([receipt]);
  await send();
  expect(mockStore.addExpense).not.toHaveBeenCalled();
});

it('still records the push when the SQLite lookup fails', async () => {
  mockStored.mockRejectedValue(new Error('db'));
  await send();
  expect(mockStore.addExpense).toHaveBeenCalledTimes(1);
});
