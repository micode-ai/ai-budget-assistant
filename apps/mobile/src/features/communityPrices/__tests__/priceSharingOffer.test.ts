jest.mock('react-native-mmkv', () => {
  const store = new Map<string, boolean>();
  return {
    MMKV: jest.fn().mockImplementation(() => ({
      getBoolean: (k: string) => store.get(k),
      set: (k: string, v: boolean) => store.set(k, v),
    })),
  };
});
const mockAuth = { user: null as Record<string, unknown> | null, updateUser: jest.fn() };
jest.mock('@/stores/authStore', () => ({ useAuthStore: { getState: () => mockAuth } }));
jest.mock('@/stores/accountStore', () => ({ useAccountStore: { getState: () => ({ currentAccountId: 'acc-1' }) } }));
const mockGetAccountKey = jest.fn();
jest.mock('@/stores/encryptionStore', () => ({
  useEncryptionStore: { getState: () => ({ getAccountKey: mockGetAccountKey }) },
}));
const mockUpdateProfile = jest.fn();
jest.mock('@/services/api', () => ({ api: { updateProfile: (...a: unknown[]) => mockUpdateProfile(...a) } }));

import { usePriceSharingOfferStore } from '@/stores/priceSharingOfferStore';
import { offerPriceSharing } from '../offerPriceSharing';
import { setPriceSharing } from '../setPriceSharing';

const pending = () => usePriceSharingOfferStore.getState().pendingUserId;

beforeEach(() => {
  jest.useFakeTimers();
  mockGetAccountKey.mockReset().mockReturnValue(null);
  mockUpdateProfile.mockReset();
  mockAuth.updateUser = jest.fn((patch) => { mockAuth.user = { ...mockAuth.user, ...patch }; });
  usePriceSharingOfferStore.setState({ pendingUserId: null });
});
afterEach(() => jest.useRealTimers());

describe('offerPriceSharing', () => {
  it('becomes due after a signed scan, once per user', () => {
    mockAuth.user = { id: 'u1', contributeCommunityPrices: false };
    expect(offerPriceSharing('token')).toBe(true);
    jest.runAllTimers();
    expect(pending()).toBe('u1');

    usePriceSharingOfferStore.getState().answer('u1');
    expect(pending()).toBeNull();
    expect(offerPriceSharing('token')).toBe(false);

    mockAuth.user = { id: 'u2', contributeCommunityPrices: false };
    expect(offerPriceSharing('token')).toBe(true);
  });

  it('asks again after an opt-in that could not be saved', () => {
    mockAuth.user = { id: 'u3', contributeCommunityPrices: false };
    usePriceSharingOfferStore.getState().answer('u3');
    usePriceSharingOfferStore.getState().forgetAnswer('u3');
    expect(offerPriceSharing('token')).toBe(true);
  });

  it('is not due without a signed scan or in an encrypted account', () => {
    mockAuth.user = { id: 'u4', contributeCommunityPrices: false };
    expect(offerPriceSharing(undefined)).toBe(false);
    mockGetAccountKey.mockReturnValue({ key: new Uint8Array(), keyVersion: 1 });
    expect(offerPriceSharing('token')).toBe(false);
  });
});

describe('setPriceSharing', () => {
  it('opts in and mirrors the leaflet notice stamp', async () => {
    mockAuth.user = { id: 'u5', contributeCommunityPrices: false };
    mockUpdateProfile.mockResolvedValue({ leafletConsentNoticeAt: '2026-12-25T10:00:00.000Z' });
    await expect(setPriceSharing(true)).resolves.toBe(true);
    expect(mockUpdateProfile).toHaveBeenCalledWith({ contributeCommunityPrices: true });
    expect(mockAuth.user).toMatchObject({
      contributeCommunityPrices: true,
      leafletConsentNoticeAt: '2026-12-25T10:00:00.000Z',
    });
  });

  it('reverts and reports a failed save', async () => {
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    mockAuth.user = { id: 'u6', contributeCommunityPrices: false };
    mockUpdateProfile.mockRejectedValue(new Error('offline'));
    await expect(setPriceSharing(true)).resolves.toBe(false);
    expect(mockAuth.user).toMatchObject({ contributeCommunityPrices: false });
    warn.mockRestore();
  });
});
