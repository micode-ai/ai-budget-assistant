// Native implementation using expo-secure-store
import * as SecureStore from 'expo-secure-store';

/**
 * SecureStore throws on any character outside `[\w.-]`, while the web storage takes every key, so a key
 * such as `lastAccountId:<userId>` failed on phones only and broke the sign-in that read it (ABA-1130).
 */
const nativeKey = (key: string) => key.replace(/[^\w.-]/g, '_');

export const secureStorage = {
  getItem: async (key: string): Promise<string | null> => {
    return await SecureStore.getItemAsync(nativeKey(key));
  },

  setItem: async (key: string, value: string): Promise<void> => {
    await SecureStore.setItemAsync(nativeKey(key), value);
  },

  removeItem: async (key: string): Promise<void> => {
    await SecureStore.deleteItemAsync(nativeKey(key));
  },
};
