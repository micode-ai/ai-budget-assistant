import { create } from 'zustand';
import { secureStorage } from '../services/secureStorage';
import { api } from '../services/api';
import type { EncryptionTier } from '@budget/shared-types';
import * as encryptionRepo from '../db/encryptionRepository';
import {
  deriveKeyFromPassphrase,
  generateX25519KeyPair,
  generateEd25519KeyPair,
  computeSharedSecret,
  wrapKey,
  unwrapKey,
  generateRecoveryKey,
  recoveryKeyFromDisplay,
  recoveryVerifier,
  getRandomBytes,
  toBase64,
  fromBase64,
} from '../services/crypto';
import { ENCRYPTION_CONFIG } from '@budget/shared-utils';
import { useEncryptionPromptStore } from './encryptionPromptStore';
import { clearTierCache } from '../services/encryptionHelper';

/** Tells the server this recovery key is whole; the API keeps the same constant. */
const USABLE_RECOVERY_PREFIX = 'v2:';
const stripRecoveryPrefix = (wrapped: string) => wrapped.replace(/^v2:/, '');

/** `none`: the user was given no key. `unopenable`: a key this profile cannot open. */
export type AccountKeyOutcome = 'loaded' | 'none' | 'unopenable' | 'failed';

interface EncryptionState {
  /** Whether the current user has set up E2EE at all */
  isSetUp: boolean;
  /** Whether the master key is currently unlocked in memory */
  isUnlocked: boolean;
  /** False when the saved recovery key was issued incomplete and cannot restore access */
  recoveryKeyUsable: boolean;
  /** Loading state for async operations */
  isLoading: boolean;
  error: string | null;
  /** In-memory map of accountId → decrypted account key bytes */
  accountKeys: Map<string, { key: Uint8Array; keyVersion: number }>;

  // Actions
  initialize: () => Promise<void>;
  setupE2EE: (passphrase: string) => Promise<{ recoveryKey: string }>;
  unlock: (passphrase: string) => Promise<void>;
  lock: () => void;
  enableAccountEncryption: (accountId: string, tier: EncryptionTier) => Promise<void>;
  fetchAccountKey: (accountId: string) => Promise<AccountKeyOutcome>;
  getAccountKey: (accountId: string) => { key: Uint8Array; keyVersion: number } | null;
  getAccountTier: (accountId: string) => Promise<EncryptionTier>;
  /** A new key for an encrypted account none of whose keys can be opened any more. */
  renewLostKey: (accountId: string) => Promise<void>;
  /** Give the account key to members who have set up encryption and have none (a non-owner: to the owner). */
  grantPendingMembers: (accountId: string) => Promise<void>;
  setupRecovery: () => Promise<{ recoveryKey: string }>;
  recoverWithKey: (recoveryKey: string, newPassphrase: string) => Promise<{ recoveryKey: string }>;
  resetE2EE: () => Promise<void>;
  clearError: () => void;
  reset: () => void;
}

// In-memory master key — never persisted to disk in plaintext
let masterKey: Uint8Array | null = null;
let identityKeyX25519: { publicKey: Uint8Array; secretKey: Uint8Array } | null = null;

/**
 * Another device may have reset encryption or changed the passphrase since this one was unlocked,
 * and in one process one user can follow another. Sealing with a master key the server's profile
 * does not know would make the result unopenable, so check it first.
 */
async function currentMasterKey(lock: () => void): Promise<Uint8Array> {
  if (!masterKey) throw new Error('Encryption is locked');
  const key = masterKey;
  const profile = await api.getEncryptionProfile();
  try {
    await unwrapKey(profile.wrappedPrivateKeyX25519, key);
  } catch {
    lock();
    throw new Error('Encryption was changed on another device. Unlock it again.');
  }
  return key;
}

export const useEncryptionStore = create<EncryptionState>()((set, get) => ({
  isSetUp: false,
  isUnlocked: false,
  recoveryKeyUsable: true,
  isLoading: false,
  error: null,
  accountKeys: new Map(),

  initialize: async () => {
    try {
      // Always verify with server — local flag may be stale from incomplete setup
      const profile = await api.getEncryptionProfile();
      if (profile?.pbkdf2Salt && profile.recoveryConfigured) {
        await secureStorage.setItem('e2ee_setup', 'true');
        set({ isSetUp: true, recoveryKeyUsable: profile.recoveryKeyUsable !== false });
      } else {
        // Profile exists but incomplete — allow re-setup
        await secureStorage.removeItem('e2ee_setup');
        set({ isSetUp: false });
      }
    } catch (e) {
      if ((e as { status?: unknown } | null)?.status === 404) {
        await secureStorage.removeItem('e2ee_setup').catch(() => undefined);
        set({ isSetUp: false });
        return;
      }
      // Not authenticated or offline — check local flag as fallback
      try {
        const hasProfile = await secureStorage.getItem('e2ee_setup');
        set({ isSetUp: hasProfile === 'true' });
      } catch {
        // Storage error
      }
    }
  },

  setupE2EE: async (passphrase: string) => {
    set({ isLoading: true, error: null });
    try {
      // 1. Generate salt and derive master key
      const salt = getRandomBytes(ENCRYPTION_CONFIG.saltLengthBytes);
      const mk = await deriveKeyFromPassphrase(passphrase, salt);

      // 2. Generate identity key pairs
      const x25519 = generateX25519KeyPair();
      const ed25519 = generateEd25519KeyPair();

      // 3. Wrap private keys with master key
      const wrappedX25519 = await wrapKey(x25519.secretKey, mk);
      const wrappedEd25519 = await wrapKey(ed25519.secretKey, mk);

      // 4. Generate recovery key and wrap MK with it
      const recovery = await generateRecoveryKey();
      const wrappedMkByRecovery = USABLE_RECOVERY_PREFIX + (await wrapKey(mk, recovery.key));

      // 5. Send to server
      await api.setupEncryption({
        pbkdf2Salt: toBase64(salt),
        publicKeyX25519: toBase64(x25519.publicKey),
        publicKeyEd25519: toBase64(ed25519.publicKey),
        wrappedPrivateKeyX25519: wrappedX25519,
        wrappedPrivateKeyEd25519: wrappedEd25519,
      });

      // 6. Set up recovery on server (server hashes the key with bcrypt)
      await api.setupRecovery({
        recoveryKeyPlaintext: await recoveryVerifier(recovery.display),
        wrappedMasterKeyByRecovery: wrappedMkByRecovery,
      });

      // 7. Store master key in memory
      masterKey = mk;
      identityKeyX25519 = x25519;

      // 8. Mark as set up
      await secureStorage.setItem('e2ee_setup', 'true');

      set({ isSetUp: true, isUnlocked: true, isLoading: false, recoveryKeyUsable: true });

      return { recoveryKey: recovery.display };
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'E2EE setup failed',
        isLoading: false,
      });
      // 409: already set up on another device. Show the unlock form instead.
      if ((error as { status?: unknown } | null)?.status === 409) await get().initialize();
      throw error;
    }
  },

  unlock: async (passphrase: string) => {
    set({ isLoading: true, error: null });
    try {
      // 1. Fetch encryption profile from server
      const profile = await api.getEncryptionProfile();

      // 2. Derive master key from passphrase + stored salt
      const salt = fromBase64(profile.pbkdf2Salt);
      const mk = await deriveKeyFromPassphrase(passphrase, salt);

      // 3. Try to unwrap private keys to verify the passphrase is correct
      const x25519SecretKey = await unwrapKey(profile.wrappedPrivateKeyX25519, mk);
      const x25519PublicKey = fromBase64(profile.publicKeyX25519);

      // 4. Store in memory
      masterKey = mk;
      identityKeyX25519 = { publicKey: x25519PublicKey, secretKey: x25519SecretKey };

      // 5. Load cached account keys from local DB
      const cachedKeys = await encryptionRepo.getAllAccountKeys();
      const accountKeys = new Map<string, { key: Uint8Array; keyVersion: number }>();
      for (const cached of cachedKeys) {
        try {
          const decryptedKey = await unwrapKey(cached.accountKey, mk);
          accountKeys.set(cached.accountId, { key: decryptedKey, keyVersion: cached.keyVersion });
        } catch {
          // Key may be stale — will be re-fetched
        }
      }

      set({
        isUnlocked: true,
        isLoading: false,
        accountKeys,
        recoveryKeyUsable: profile.recoveryKeyUsable !== false,
      });
    } catch (error) {
      masterKey = null;
      identityKeyX25519 = null;
      set({
        error: error instanceof Error ? error.message : 'Failed to unlock encryption',
        isLoading: false,
      });
      throw error;
    }
  },

  lock: () => {
    masterKey = null;
    identityKeyX25519 = null;
    set({
      isUnlocked: false,
      accountKeys: new Map(),
    });
  },

  enableAccountEncryption: async (accountId: string, tier: EncryptionTier) => {
    set({ isLoading: true, error: null });
    try {
      if (tier === 0) throw new Error('Invalid tier');
      const mk = await currentMasterKey(get().lock);

      // 1. Generate a new account key
      const accountKey = getRandomBytes(ENCRYPTION_CONFIG.aesKeyLengthBits / 8);

      // 2. Wrap it with master key for storage
      const wrappedAccountKey = await wrapKey(accountKey, mk);

      // 3. Enable on server
      await api.enableAccountEncryption(accountId, { tier, wrappedAccountKey });

      // 4. Cache locally (wrapped with MK)
      await encryptionRepo.setAccountKey(accountId, wrappedAccountKey, 1);

      // 5. Store in memory
      const accountKeys = new Map(get().accountKeys);
      accountKeys.set(accountId, { key: accountKey, keyVersion: 1 });

      // 6. Clear tier cache so maybeEncrypt picks up the new tier immediately
      clearTierCache(accountId);

      set({ accountKeys, isLoading: false });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to enable encryption',
        isLoading: false,
      });
      throw error;
    }
  },

  fetchAccountKey: async (accountId: string) => {
    if (get().accountKeys.has(accountId)) return 'loaded';
    let response;
    try {
      if (!masterKey || !identityKeyX25519) return 'failed';
      response = await api.getAccountEncryptionKey(accountId);
    } catch (e) {
      if ((e as { status?: unknown } | null)?.status === 404) return 'none';
      console.warn('Account key not fetched:', e instanceof Error ? e.message : String(e));
      return 'failed';
    }

    try {
      let accountKey: Uint8Array;
      if (response.wrappingMethod === 'master_key') {
        // Wrapped with our master key
        accountKey = await unwrapKey(response.wrappedAccountKey, masterKey);
      } else {
        // Wrapped with ECDH shared secret — need to compute it
        const granterPublicKey = fromBase64(response.wrappedBy);
        const sharedSecret = computeSharedSecret(identityKeyX25519.secretKey, granterPublicKey);
        accountKey = await unwrapKey(response.wrappedAccountKey, sharedSecret);
      }

      // Cache locally (re-wrap with MK for local persistence)
      const wrappedForLocal = await wrapKey(accountKey, masterKey);
      await encryptionRepo.setAccountKey(accountId, wrappedForLocal, response.keyVersion).catch((e) =>
        console.warn('Account key not cached:', e instanceof Error ? e.message : String(e)),
      );

      // Store in memory
      const accountKeys = new Map(get().accountKeys);
      accountKeys.set(accountId, { key: accountKey, keyVersion: response.keyVersion });
      set({ accountKeys });
      return 'loaded';
    } catch (error) {
      console.warn('Account key cannot be opened:', error instanceof Error ? error.message : String(error));
      return 'unopenable';
    }
  },

  getAccountKey: (accountId: string) => {
    return get().accountKeys.get(accountId) ?? null;
  },

  getAccountTier: async (accountId: string): Promise<EncryptionTier> => {
    try {
      const status = await api.getAccountEncryptionStatus(accountId);
      return status.encryptionTier as EncryptionTier;
    } catch {
      return 0;
    }
  },

  renewLostKey: async (accountId: string) => {
    const { encryptionTier } = await api.getAccountEncryptionStatus(accountId);
    if (encryptionTier > 0) await get().enableAccountEncryption(accountId, encryptionTier);
  },

  grantPendingMembers: async (accountId: string) => {
    const accountKey = get().accountKeys.get(accountId);
    if (!accountKey) return;
    const waiting = (await api.getPendingKeyGrants(accountId)).filter((m) => m.publicKeyX25519);
    if (waiting.length === 0) return;
    await currentMasterKey(get().lock);
    for (const member of waiting) {
      if (!identityKeyX25519) return;
      const shared = computeSharedSecret(identityKeyX25519.secretKey, fromBase64(member.publicKeyX25519!));
      await api.grantEncryptionKey(accountId, {
        targetUserId: member.userId,
        wrappedAccountKey: await wrapKey(accountKey.key, shared),
        wrappingMethod: 'ecdh',
      });
    }
  },

  setupRecovery: async () => {
    set({ isLoading: true, error: null });
    try {
      const mk = await currentMasterKey(get().lock);
      const recovery = await generateRecoveryKey();
      const wrappedMkByRecovery = USABLE_RECOVERY_PREFIX + (await wrapKey(mk, recovery.key));

      await api.setupRecovery({
        recoveryKeyPlaintext: await recoveryVerifier(recovery.display),
        wrappedMasterKeyByRecovery: wrappedMkByRecovery,
      });

      set({ isLoading: false, recoveryKeyUsable: true });
      return { recoveryKey: recovery.display };
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to setup recovery',
        isLoading: false,
      });
      throw error;
    }
  },

  recoverWithKey: async (recoveryKeyDisplay: string, newPassphrase: string) => {
    set({ isLoading: true, error: null });
    try {
      // 1. The server checks the key and returns everything the old master key sealed
      const response = await api.recoverEncryption(await recoveryVerifier(recoveryKeyDisplay));
      const oldMk = await unwrapKey(
        stripRecoveryPrefix(response.wrappedMasterKeyByRecovery),
        await recoveryKeyFromDisplay(recoveryKeyDisplay),
      );

      // 2. A master key from the new passphrase
      const newSalt = getRandomBytes(ENCRYPTION_CONFIG.saltLengthBytes);
      const newMk = await deriveKeyFromPassphrase(newPassphrase, newSalt);
      const rewrap = async (wrapped: string) => wrapKey(await unwrapKey(wrapped, oldMk), newMk);

      const accountKeys: { accountId: string; wrappedAccountKey: string }[] = [];
      for (const k of response.accountKeys) {
        try {
          accountKeys.push({ accountId: k.accountId, wrappedAccountKey: await rewrap(k.wrappedAccountKey) });
        } catch {
          // Sealed by a profile that was reset since: it could not be opened before either.
        }
      }
      const recovery = await generateRecoveryKey();

      // 3. Everything is stored in one request, or nothing is
      await api.completeRecovery({
        pbkdf2Salt: toBase64(newSalt),
        publicKeyX25519: response.publicKeyX25519,
        publicKeyEd25519: response.publicKeyEd25519,
        wrappedPrivateKeyX25519: await rewrap(response.wrappedPrivateKeyX25519),
        wrappedPrivateKeyEd25519: await rewrap(response.wrappedPrivateKeyEd25519),
        recoveryKeyPlaintext: await recoveryVerifier(recovery.display),
        wrappedMasterKeyByRecovery: USABLE_RECOVERY_PREFIX + (await wrapKey(newMk, recovery.key)),
        accountKeys,
      });

      masterKey = newMk;
      identityKeyX25519 = {
        publicKey: fromBase64(response.publicKeyX25519),
        secretKey: await unwrapKey(response.wrappedPrivateKeyX25519, oldMk),
      };
      // Local copies are sealed by the old master key; they are fetched again when needed.
      await encryptionRepo.deleteAllAccountKeys().catch(() => undefined);
      await secureStorage.setItem('e2ee_setup', 'true');
      set({ isSetUp: true, isUnlocked: true, isLoading: false, recoveryKeyUsable: true, accountKeys: new Map() });
      return { recoveryKey: recovery.display };
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Recovery failed',
        isLoading: false,
      });
      throw error;
    }
  },

  resetE2EE: async () => {
    set({ isLoading: true, error: null });
    try {
      await api.resetEncryptionProfile();
      clearTierCache();
      await encryptionRepo.deleteAllAccountKeys().catch(() => undefined);
      await secureStorage.removeItem('e2ee_setup');
      masterKey = null;
      identityKeyX25519 = null;
      set({
        isSetUp: false,
        isUnlocked: false,
        isLoading: false,
        error: null,
        accountKeys: new Map(),
      });
    } catch (error) {
      set({
        error: error instanceof Error ? error.message : 'Failed to reset encryption',
        isLoading: false,
      });
      throw error;
    }
  },

  clearError: () => set({ error: null }),

  reset: () => {
    clearTierCache();
    useEncryptionPromptStore.getState().reset();
    masterKey = null;
    identityKeyX25519 = null;
    set({
      isSetUp: false,
      isUnlocked: false,
      isLoading: false,
      error: null,
      accountKeys: new Map(),
    });
  },
}));
