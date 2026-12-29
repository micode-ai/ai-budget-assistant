/** The real store and the real cryptography against a server that only keeps what it is sent. */
import { webcrypto } from 'crypto';
import { useEncryptionStore } from '../encryptionStore';

if (!globalThis.crypto) {
  // @ts-ignore - polyfill for test environment
  globalThis.crypto = webcrypto;
}

jest.mock('../../services/crypto', () => jest.requireActual('../../services/crypto.web'));
jest.mock('../../services/secureStorage', () => ({
  secureStorage: { getItem: jest.fn(async () => null), setItem: jest.fn(async () => {}), removeItem: jest.fn(async () => {}) },
}));
jest.mock('../../db/encryptionRepository', () => ({
  getAllAccountKeys: jest.fn(async () => []),
  setAccountKey: jest.fn(async () => {}),
  deleteAllAccountKeys: jest.fn(async () => {}),
}));

/** Per user: the profile and the key row for `acc`. */
const mockServer: Record<string, { profile: any; key: any }> = {};
let mockUser = 'owner';
jest.mock('../../services/api', () => ({
  api: {
    setupEncryption: async (dto: any) => void (mockServer[mockUser] = { profile: { ...dto }, key: null }),
    setupRecovery: async (dto: any) => void Object.assign(mockServer[mockUser].profile, dto),
    getEncryptionProfile: async () => mockServer[mockUser].profile,
    enableAccountEncryption: async (_id: string, dto: any) =>
      void (mockServer[mockUser].key = { wrappedAccountKey: dto.wrappedAccountKey, wrappingMethod: 'master_key', wrappedBy: mockUser, keyVersion: 1 }),
    getAccountEncryptionKey: async () => {
      const { key } = mockServer[mockUser];
      if (!key) throw Object.assign(new Error('none'), { status: 404 });
      return key;
    },
    recoverEncryption: async (typed: string) => {
      const { profile, key } = mockServer[mockUser];
      if (typed !== profile.recoveryKeyPlaintext) throw new Error('Invalid recovery key');
      return { ...profile, accountKeys: [{ accountId: 'acc', wrappedAccountKey: key.wrappedAccountKey }] };
    },
    completeRecovery: async ({ accountKeys, ...profile }: any) => {
      mockServer[mockUser].profile = profile;
      mockServer[mockUser].key.wrappedAccountKey = accountKeys[0].wrappedAccountKey;
    },
    getPendingKeyGrants: async () =>
      Object.entries(mockServer)
        .filter(([, u]) => !u.key)
        .map(([userId, u]) => ({ userId, name: null, publicKeyX25519: u.profile.publicKeyX25519 })),
    grantEncryptionKey: async (_id: string, dto: any) =>
      void (mockServer[dto.targetUserId].key = {
        ...dto,
        wrappedBy: mockServer[mockUser].profile.publicKeyX25519,
        keyVersion: 1,
      }),
  },
}));

const store = () => useEncryptionStore.getState();
const accountKey = () => Array.from(store().getAccountKey('acc')!.key);

test('the recovery key on paper restores the account key under a new passphrase', async () => {
  mockUser = 'owner';
  const { recoveryKey } = await store().setupE2EE('first passphrase');
  await store().enableAccountEncryption('acc', 1);
  const original = accountKey();
  expect(JSON.stringify(mockServer)).not.toContain(recoveryKey);

  store().reset();
  const next = await store().recoverWithKey(recoveryKey, 'second passphrase');
  expect(next.recoveryKey).not.toBe(recoveryKey);
  await store().fetchAccountKey('acc');
  expect(accountKey()).toEqual(original);

  store().reset();
  await expect(store().unlock('first passphrase')).rejects.toThrow();
  await store().unlock('second passphrase');
  await store().fetchAccountKey('acc');
  expect(accountKey()).toEqual(original);

  store().reset();
  await store().recoverWithKey(next.recoveryKey, 'third passphrase');
  await store().fetchAccountKey('acc');
  expect(accountKey()).toEqual(original);
}, 60_000);

test('the owner shares the account key with a member who set up encryption', async () => {
  mockUser = 'member';
  store().reset();
  await store().setupE2EE('member passphrase');
  expect(await store().fetchAccountKey('acc')).toBe('none');

  store().reset();
  mockUser = 'owner';
  await store().unlock('third passphrase');
  await store().fetchAccountKey('acc');
  const original = accountKey();
  await store().grantPendingMembers('acc');

  store().reset();
  mockUser = 'member';
  await store().unlock('member passphrase');
  expect(await store().fetchAccountKey('acc')).toBe('loaded');
  expect(accountKey()).toEqual(original);
}, 60_000);
