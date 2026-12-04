import { api } from '../services/api';
import { secureStorage } from '../services/secureStorage';
import type { AuthStoreSet, ClientUser } from './authStore.types';

/**
 * The server's registration date from a `GET /users/me` response (its `createdAt`), as an ISO
 * string, or `undefined` when absent or unreadable.
 *
 * This is the ONLY source of `ClientUser.registeredAt`. The user's own `createdAt` is built on the
 * device (`new Date()`) by every sign-in path, so it means "when this device signed in", and a
 * feature that asks "is this account new?" (the first-week card) must never read it.
 */
export function profileRegisteredAt(profile: unknown): string | undefined {
  if (!profile || typeof profile !== 'object') return undefined;
  const raw = (profile as { createdAt?: unknown }).createdAt;
  if (typeof raw !== 'string' && !(raw instanceof Date)) return undefined;
  const t = new Date(raw).getTime();
  return Number.isNaN(t) ? undefined : new Date(t).toISOString();
}

/**
 * Fire-and-forget: fetches the profile and stores `registeredAt` on the signed-in user, then
 * persists the user. Used by the paths that sign in without a profile round trip (a saved session
 * on cold start, a credential restore, email verification). Writes only if `userId` is still the
 * signed-in user and the access token is still on the device: a sign-out racing the response must
 * not get its user JSON written back, and one landing mid-write removes it again. A failure is
 * expected offline and is a `console.warn`, never an error.
 */
export async function refreshRegisteredAt(set: AuthStoreSet, userId: string): Promise<void> {
  try {
    const registeredAt = profileRegisteredAt(await api.getProfile());
    if (!registeredAt) return;
    let next = null as ClientUser | null;
    set((s) => {
      if (!s.user || s.user.id !== userId) return {};
      next = { ...s.user, registeredAt };
      return { user: next };
    });
    if (!next) return;
    if ((await secureStorage.getItem('accessToken')) == null) return;
    await secureStorage.setItem('user', JSON.stringify(next));
    if ((await secureStorage.getItem('accessToken')) == null) await secureStorage.removeItem('user');
  } catch (e) {
    console.warn('[auth] registration date refresh failed:', e);
  }
}
