import { MMKV } from 'react-native-mmkv';

/** Keyed by user, so it survives sign-out and a second person on the device still gets their own. */
const mmkv = new MMKV({ id: 'first-receipt' });

export function wasFirstReceiptShown(userId: string): boolean {
  return mmkv.getBoolean(userId) ?? false;
}

export function markFirstReceiptShown(userId: string): void {
  mmkv.set(userId, true);
}
