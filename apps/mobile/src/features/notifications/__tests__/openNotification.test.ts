import { openNotification } from '../openNotification';
import { openNotificationData } from '@/services/notifications';
import { switchAccountAndReload } from '@/stores/switchAccountAndReload';

const mockMarkRead = jest.fn();
jest.mock('@/services/notifications', () => ({ openNotificationData: jest.fn() }));
jest.mock('@/stores/switchAccountAndReload', () => ({ switchAccountAndReload: jest.fn() }));
jest.mock('@/stores/accountStore', () => ({
  useAccountStore: { getState: () => ({ currentAccountId: 'a1', accounts: [{ id: 'a1' }, { id: 'a2' }] }) },
}));
jest.mock('@/stores/notificationHistoryStore', () => ({
  useNotificationHistoryStore: { getState: () => ({ markRead: mockMarkRead }) },
}));

const entry = {
  id: 'n1', type: 'budget_alert', title: 't', body: 'b', readAt: null, createdAt: '2026-12-26T00:00:00Z',
  data: { type: 'budget_alert', budgetId: 'b1' },
};

describe('openNotification', () => {
  beforeEach(() => jest.clearAllMocks());

  it('selects the entry\'s account before opening it', async () => {
    await openNotification({ ...entry, accountId: 'a2' });
    expect(mockMarkRead).toHaveBeenCalledWith('n1');
    expect(switchAccountAndReload).toHaveBeenCalledWith('a2');
    expect(openNotificationData).toHaveBeenCalledWith(entry.data);
  });

  it('stays on the current account for its own entry, and for an account no longer listed', async () => {
    await openNotification({ ...entry, accountId: 'a1' });
    await openNotification({ ...entry, accountId: 'gone' });
    expect(switchAccountAndReload).not.toHaveBeenCalled();
    expect(openNotificationData).toHaveBeenCalledTimes(2);
  });
});
