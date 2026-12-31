const mockStore = new Map<string, string>();
// The real module's own rule: any other character throws.
const mockCheck = (key: string) => {
  if (!/^[\w.-]+$/.test(key)) throw new Error('Invalid key provided to SecureStore');
  return key;
};
jest.mock('expo-secure-store', () => ({
  getItemAsync: async (k: string) => mockStore.get(mockCheck(k)) ?? null,
  setItemAsync: async (k: string, v: string) => void mockStore.set(mockCheck(k), v),
  deleteItemAsync: async (k: string) => void mockStore.delete(mockCheck(k)),
}));

import { secureStorage } from '../secureStorage.native';

it('stores a key SecureStore itself would refuse', async () => {
  await secureStorage.setItem('lastAccountId:u-1', 'a');
  expect(await secureStorage.getItem('lastAccountId:u-1')).toBe('a');
  expect(await secureStorage.getItem('lastAccountId:u-2')).toBeNull();
  await secureStorage.removeItem('lastAccountId:u-1');
  expect(await secureStorage.getItem('lastAccountId:u-1')).toBeNull();
});

it('leaves an ordinary key as it is, so stored sessions survive the update', async () => {
  await secureStorage.setItem('accessToken', 't');
  expect(mockStore.get('accessToken')).toBe('t');
});
