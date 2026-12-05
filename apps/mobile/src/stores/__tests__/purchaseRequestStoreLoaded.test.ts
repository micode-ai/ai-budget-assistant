jest.mock('@/services/api', () => ({ api: { getPurchaseRequests: jest.fn() } }));
jest.mock('@/stores/expenseStore', () => ({ useExpenseStore: { getState: () => ({}) } }));
jest.mock('@/stores/familyFeedStore', () => ({ useFamilyFeedStore: { getState: () => ({}) } }));
let mockAccountId: string | null = 'a';
jest.mock('@/stores/accountStore', () => ({
  useAccountStore: { getState: () => ({ currentAccountId: mockAccountId }) },
}));

import { api } from '@/services/api';
import { usePurchaseRequestStore } from '../purchaseRequestStore';

const getPurchaseRequests = api.getPurchaseRequests as jest.Mock;

beforeEach(() => {
  mockAccountId = 'a';
  getPurchaseRequests.mockReset();
  usePurchaseRequestStore.getState().reset();
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
});

describe('purchaseRequestStore.loadedAccountId', () => {
  // Catches: the Plan tab reading "no requests" before the account's list answered.
  it('is stamped by a successful unfiltered load and cleared by reset', async () => {
    getPurchaseRequests.mockResolvedValueOnce([]);
    await usePurchaseRequestStore.getState().loadRequests();
    expect(usePurchaseRequestStore.getState().loadedAccountId).toBe('a');
    usePurchaseRequestStore.getState().reset();
    expect(usePurchaseRequestStore.getState().loadedAccountId).toBeNull();
  });

  // Catches: a failed load read as an empty list.
  it('is not stamped by a failed load', async () => {
    getPurchaseRequests.mockRejectedValueOnce(new Error('offline'));
    await usePurchaseRequestStore.getState().loadRequests();
    expect(usePurchaseRequestStore.getState().loadedAccountId).toBeNull();
  });

  // Catches: a status-filtered list (e.g. approved only) read as "nothing pending".
  it('a filtered load clears the stamp', async () => {
    getPurchaseRequests.mockResolvedValueOnce([]);
    await usePurchaseRequestStore.getState().loadRequests();
    getPurchaseRequests.mockResolvedValueOnce([]);
    await usePurchaseRequestStore.getState().loadRequests('APPROVED');
    expect(usePurchaseRequestStore.getState().loadedAccountId).toBeNull();
  });

  // Catches: account A's requests stamped as account B's after a switch mid-request.
  it('is not stamped when the account changed during the load', async () => {
    getPurchaseRequests.mockImplementationOnce(async () => {
      mockAccountId = 'b';
      return [];
    });
    await usePurchaseRequestStore.getState().loadRequests();
    expect(usePurchaseRequestStore.getState().loadedAccountId).toBeNull();
  });
});
