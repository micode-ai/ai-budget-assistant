const mockAccount = { id: 'acc-1' as string | null };

jest.mock('@/services/api', () => ({
  api: {
    getInstallmentPlans: jest.fn(),
    getInstallmentsCommitted: jest.fn(),
    payInstallment: jest.fn(),
    getInstallmentPlan: jest.fn(),
    undoInstallmentPayment: jest.fn(),
    updateInstallmentPlan: jest.fn(),
  },
}));
jest.mock('../accountStore', () => ({
  useAccountStore: { getState: () => ({ currentAccountId: mockAccount.id }) },
}));

import { api } from '@/services/api';
import { useInstallmentStore } from '../installmentStore';

const getPlans = api.getInstallmentPlans as jest.Mock;
const getCommitted = api.getInstallmentsCommitted as jest.Mock;
const payInstallment = api.payInstallment as jest.Mock;

describe('installmentStore (ABA-914)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockAccount.id = 'acc-1';
    useInstallmentStore.getState().reset();
    getCommitted.mockResolvedValue([]);
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  it('a failed first load is an error, never an empty list', async () => {
    getPlans.mockRejectedValue(new TypeError('Failed to fetch'));
    await useInstallmentStore.getState().loadPlans();
    expect(useInstallmentStore.getState().status).toBe('error');
  });

  it('a successful empty load is ready', async () => {
    getPlans.mockResolvedValue([]);
    await useInstallmentStore.getState().loadPlans();
    expect(useInstallmentStore.getState()).toMatchObject({ status: 'ready', plans: [], loadedAccountId: 'acc-1' });
  });

  it('a failed reload keeps the list already shown for the same account', async () => {
    getPlans.mockResolvedValueOnce([{ id: 'p1' }]);
    await useInstallmentStore.getState().loadPlans();
    getPlans.mockRejectedValueOnce(new Error('offline'));
    await useInstallmentStore.getState().loadPlans();
    expect(useInstallmentStore.getState()).toMatchObject({ status: 'ready', plans: [{ id: 'p1' }] });
  });

  it('drops an answer that lands after the account switched', async () => {
    let resolve!: (v: unknown) => void;
    getPlans.mockReturnValue(new Promise((r) => (resolve = r)));
    const load = useInstallmentStore.getState().loadPlans();
    mockAccount.id = 'acc-2';
    resolve([{ id: 'old-account-plan' }]);
    await load;
    expect(useInstallmentStore.getState().plans).toEqual([]);
  });

  it('pays with the device calendar day and replaces the plan in the list', async () => {
    getPlans.mockResolvedValue([{ id: 'p1', status: 'active' }]);
    await useInstallmentStore.getState().loadPlans();
    payInstallment.mockResolvedValue({ id: 'p1', status: 'completed' });
    await useInstallmentStore.getState().payPayment('p1', 'pay-1');
    expect(payInstallment).toHaveBeenCalledWith('p1', 'pay-1', expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/), undefined);
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    expect(payInstallment.mock.calls[0][2]).toBe(today);
    expect(useInstallmentStore.getState().plans).toEqual([{ id: 'p1', status: 'completed' }]);
  });

  // The detail screen opened directly (page refresh, reminder push): the list was never loaded.
  describe('without a loaded list (ABA-1036)', () => {
    const paid = { id: 'p1', payments: [{ id: 'pay-1', status: 'paid' }] };
    const pending = { id: 'p1', payments: [{ id: 'pay-1', status: 'pending' }] };

    it('shows the fetched plan, then what undo and edit returned', async () => {
      (api.getInstallmentPlan as jest.Mock).mockResolvedValue(paid);
      await useInstallmentStore.getState().fetchPlan('p1');
      expect(useInstallmentStore.getState().plans).toEqual([paid]);

      (api.undoInstallmentPayment as jest.Mock).mockResolvedValue(pending);
      await useInstallmentStore.getState().undoPayment('p1', 'pay-1', true);
      expect(useInstallmentStore.getState().plans).toEqual([pending]);

      const renamed = { ...pending, name: 'New name' };
      (api.updateInstallmentPlan as jest.Mock).mockResolvedValue(renamed);
      await useInstallmentStore.getState().updatePlan('p1', {});
      expect(useInstallmentStore.getState().plans).toEqual([renamed]);
    });

    it('still drops an undo that lands after the account switched', async () => {
      let resolve!: (v: unknown) => void;
      (api.undoInstallmentPayment as jest.Mock).mockReturnValue(new Promise((r) => (resolve = r)));
      const undo = useInstallmentStore.getState().undoPayment('p1', 'pay-1', true);
      mockAccount.id = 'acc-2';
      resolve(pending);
      await undo;
      expect(useInstallmentStore.getState().plans).toEqual([]);
    });
  });
});
