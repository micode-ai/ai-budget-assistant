/**
 * `registeredAt` is the server's registration date (`GET /users/me`'s `createdAt`), the only date
 * the first-week card may read. The client builds every user with `createdAt: new Date()`, so that
 * field is "when this device signed in", never "when the account was made".
 */
jest.mock('../../services/secureStorage', () => ({
  secureStorage: {
    setItem: jest.fn().mockResolvedValue(undefined),
    getItem: jest.fn(),
    removeItem: jest.fn().mockResolvedValue(undefined),
  },
}));
jest.mock('../../services/api', () => ({ api: { getProfile: jest.fn() } }));

import { profileRegisteredAt, refreshRegisteredAt } from '../authRegisteredAt';
import { api } from '../../services/api';
import { secureStorage } from '../../services/secureStorage';

const getProfile = api.getProfile as jest.Mock;
const setItem = secureStorage.setItem as jest.Mock;
const getItem = secureStorage.getItem as jest.Mock;
const removeItem = secureStorage.removeItem as jest.Mock;

describe('profileRegisteredAt', () => {
  it('reads a parseable createdAt as an ISO string', () => {
    expect(profileRegisteredAt({ createdAt: '2026-12-03T12:00:00.000Z' })).toBe('2026-12-03T12:00:00.000Z');
  });
  it('is undefined for a missing, unparseable or non-object profile', () => {
    expect(profileRegisteredAt({})).toBeUndefined();
    expect(profileRegisteredAt({ createdAt: 'garbage' })).toBeUndefined();
    expect(profileRegisteredAt({ createdAt: 42 })).toBeUndefined();
    expect(profileRegisteredAt(null)).toBeUndefined();
    expect(profileRegisteredAt(undefined)).toBeUndefined();
  });
});

describe('refreshRegisteredAt', () => {
  type S = { user: { id: string; registeredAt?: string } | null };
  function harness(initial: S) {
    let state = initial;
    const set = jest.fn((u: Partial<S> | ((s: S) => Partial<S>)) => {
      state = { ...state, ...(typeof u === 'function' ? u(state) : u) };
    });
    return { set, get: () => state };
  }
  beforeEach(() => {
    jest.clearAllMocks();
    getItem.mockResolvedValue('tok');
  });

  it('does not persist the user when sign-out already removed the token', async () => {
    getProfile.mockResolvedValue({ createdAt: '2026-12-03T12:00:00.000Z' });
    getItem.mockResolvedValue(null);
    const h = harness({ user: { id: 'u1' } });
    await refreshRegisteredAt(h.set as never, 'u1');
    expect(setItem).not.toHaveBeenCalledWith('user', expect.anything());
  });

  it('removes the user it just wrote if sign-out removed the token meanwhile', async () => {
    getProfile.mockResolvedValue({ createdAt: '2026-12-03T12:00:00.000Z' });
    getItem.mockResolvedValueOnce('tok').mockResolvedValueOnce(null);
    const h = harness({ user: { id: 'u1' } });
    await refreshRegisteredAt(h.set as never, 'u1');
    expect(setItem).toHaveBeenCalledWith('user', expect.any(String));
    expect(removeItem).toHaveBeenCalledWith('user');
  });

  it('stores and persists registeredAt for the same signed-in user', async () => {
    getProfile.mockResolvedValue({ createdAt: '2026-12-03T12:00:00.000Z' });
    const h = harness({ user: { id: 'u1' } });
    await refreshRegisteredAt(h.set as never, 'u1');
    expect(h.get().user?.registeredAt).toBe('2026-12-03T12:00:00.000Z');
    expect(setItem).toHaveBeenCalledWith('user', JSON.stringify({ id: 'u1', registeredAt: '2026-12-03T12:00:00.000Z' }));
  });

  it('writes nothing when another user is signed in by the time the profile answers', async () => {
    getProfile.mockResolvedValue({ createdAt: '2026-12-03T12:00:00.000Z' });
    const h = harness({ user: { id: 'u2' } });
    await refreshRegisteredAt(h.set as never, 'u1');
    expect(h.get().user?.registeredAt).toBeUndefined();
    expect(setItem).not.toHaveBeenCalled();
  });

  it('warns, never errors, and leaves the user alone when the profile fails', async () => {
    getProfile.mockRejectedValue(new TypeError('Failed to fetch'));
    const warn = jest.spyOn(console, 'warn').mockImplementation(() => {});
    const error = jest.spyOn(console, 'error').mockImplementation(() => {});
    const h = harness({ user: { id: 'u1' } });
    await refreshRegisteredAt(h.set as never, 'u1');
    expect(h.get().user?.registeredAt).toBeUndefined();
    expect(warn).toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
    warn.mockRestore();
    error.mockRestore();
  });
});
