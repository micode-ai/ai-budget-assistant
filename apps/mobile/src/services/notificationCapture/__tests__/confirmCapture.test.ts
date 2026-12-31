const mockAppState = { currentState: 'active' };
const mockPermission = jest.fn();
const mockSchedule = jest.fn();
let mockPrivacy = false;

jest.mock('react-native', () => ({ AppState: { get currentState() { return mockAppState.currentState; } } }));
jest.mock('expo-notifications', () => ({
  getPermissionsAsync: () => mockPermission(),
  setNotificationChannelAsync: async () => null,
  scheduleNotificationAsync: (r: any) => mockSchedule(r),
  AndroidImportance: { LOW: 4 },
}));
jest.mock('@/i18n', () => ({ __esModule: true, default: { t: (k: string) => k } }));
jest.mock('@/stores/privacyStore', () => ({ usePrivacyStore: { getState: () => ({ privacyMode: mockPrivacy }) } }));

import { confirmCapture } from '../confirmCapture';
import { useCaptureToastStore } from '@/stores/captureToastStore';

const expense = { id: 'e', accountId: 'a', amount: 45.9, currencyCode: 'PLN', description: 'Biedronka' };
const toast = () => useCaptureToastStore.getState();

beforeEach(() => {
  toast().clear();
  mockAppState.currentState = 'active';
  mockPrivacy = false;
  mockPermission.mockReset().mockResolvedValue({ status: 'granted' });
  mockSchedule.mockReset().mockResolvedValue('id');
});

it('shows a message in the open app and no system notification', async () => {
  await confirmCapture(expense);
  expect(toast()).toMatchObject({ count: 1, last: { expenseId: 'e', accountId: 'a' } });
  expect(toast().last?.label).toMatch(/45[.,]90.*Biedronka/);
  expect(mockSchedule).not.toHaveBeenCalled();
});

it('sends a system notification in the background', async () => {
  mockAppState.currentState = 'background';
  await confirmCapture(expense);
  expect(mockSchedule.mock.calls[0][0].content.data).toEqual({ type: 'notification_capture', expenseId: 'e', accountId: 'a' });
  expect(toast().count).toBe(0);
});

it('keeps the message for the next opening when it may not or cannot notify', async () => {
  mockAppState.currentState = 'background';
  jest.spyOn(console, 'warn').mockImplementation(() => undefined);
  mockPermission.mockResolvedValueOnce({ status: 'denied' });
  await confirmCapture(expense);
  mockSchedule.mockRejectedValueOnce(new Error('x'));
  await confirmCapture({ ...expense, id: 'e2' });
  expect(toast()).toMatchObject({ count: 2, last: { expenseId: 'e2' } });
});

it('leaves the amount out while amounts are hidden', async () => {
  mockPrivacy = true;
  await confirmCapture(expense);
  expect(toast().last?.label).toBe('Biedronka');
});
