/**
 * Convenience wrappers around encryptionMiddleware + encryptionStore
 * for use in data stores. These helpers check whether E2EE is enabled
 * for the current account and encrypt/decrypt accordingly.
 */
import { markUnopened } from './readableRows';
import type { EncryptionTier } from '@budget/shared-types';
import { encryptForSync, decryptFromSync } from './encryptionMiddleware';

import { api } from './api';
import { isDemoAccountId } from '@/features/demo/demoAccount';
import { useEncryptionPromptStore } from '@/stores/encryptionPromptStore';

// Lazy imports to avoid circular dependency with stores
function getEncryptionStore() {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  return require('../stores/encryptionStore').useEncryptionStore;
}

/** Encryption tier cache to avoid repeated API calls */
const tierCache = new Map<string, { tier: EncryptionTier; ts: number }>();
const TIER_CACHE_TTL = 60_000; // 1 minute

/**
 * Whether this session can encrypt for the account right now: the master key
 * is unlocked and the account's key is loaded. A write that MUST be encrypted
 * (a child's name, ABA-800) checks this first instead of failing later.
 */
export function canEncryptFor(accountId: string): boolean {
  const state = getEncryptionStore().getState();
  return !!state.isUnlocked && !!state.getAccountKey(accountId);
}

/** The account is encrypted and this device holds no open key for it: nothing readable may be sent. */
export class EncryptionLockedError extends Error {
  readonly code = 'ENCRYPTION_LOCKED';
  constructor() {
    super('Encryption is locked');
    this.name = 'EncryptionLockedError';
  }
}

/**
 * Throws when the tier was never read and cannot be read now: that must not pass for "not encrypted".
 * A failed request falls back to the last answer, so that a status outage does not stop writes on
 * an account known to be plain. `fresh` accepts neither the cache nor the fallback.
 */
export async function getAccountEncryptionTier(
  accountId: string,
  { fresh = false }: { fresh?: boolean } = {},
): Promise<EncryptionTier> {
  const cached = tierCache.get(accountId);
  if (!fresh && cached && Date.now() - cached.ts < TIER_CACHE_TTL) return cached.tier;
  let tier: EncryptionTier | undefined;
  try {
    const status = await api.getAccountEncryptionStatus(accountId);
    tier = (status as { encryptionTier?: EncryptionTier } | null | undefined)?.encryptionTier;
  } catch (e) {
    if (!fresh && cached) return cached.tier;
    throw e;
  }
  if (typeof tier !== 'number') throw new Error('Encryption tier missing from response');
  tierCache.set(accountId, { tier, ts: Date.now() });
  return tier;
}

export function clearTierCache(accountId?: string) {
  if (accountId) {
    tierCache.delete(accountId);
  } else {
    tierCache.clear();
  }
}

export interface SealOptions {
  /** A retry nobody is waiting on: a locked account fails at once instead of asking to unlock. */
  background?: boolean;
  /**
   * Nothing resends this write and no screen waits for it, so after "Not now" it goes on waiting for
   * the next unlock. The request must name its account: another one may be open by then.
   */
  patient?: boolean;
}

/** Whether the server holds a copy of the account key for this user. Needs no passphrase. */
async function holdsAccountKey(accountId: string): Promise<boolean> {
  try {
    await api.getAccountEncryptionKey(accountId);
    return true;
  } catch (e) {
    if ((e as { status?: unknown } | null)?.status === 404) return false;
    throw e;
  }
}

/**
 * The key a write must be sealed with, or null when it goes out as it is: the account is not
 * encrypted, or this member was never given a key (nothing on this device could seal it).
 * A locked account asks for the passphrase; put off, the write throws `EncryptionLockedError`
 * and stays on the device.
 */
export async function keyForWrite(
  accountId: string,
  { background, patient }: SealOptions = {},
): Promise<{ key: Uint8Array; keyVersion: number } | null> {
  if (!accountId || isDemoAccountId(accountId)) return null;
  if ((await getAccountEncryptionTier(accountId)) === 0) return null;

  const state = () => getEncryptionStore().getState();
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { useAccountStore } = require('../stores/accountStore') as typeof import('../stores/accountStore');
  const opened = useAccountStore.getState().currentAccountId;
  const loadKey = async () => {
    const loaded = state().getAccountKey(accountId);
    if (loaded) return loaded;
    const outcome = await state().fetchAccountKey(accountId);
    const fetched = state().getAccountKey(accountId);
    if (fetched) return fetched;
    if (outcome === 'none') return null;
    throw new EncryptionLockedError();
  };

  if (state().isUnlocked) return loadKey();
  if (!(await holdsAccountKey(accountId))) return null;
  if (background) {
    useEncryptionPromptStore.getState().suggestUnlock();
    throw new EncryptionLockedError();
  }
  if (!(await useEncryptionPromptStore.getState().requestUnlock({ patient }))) throw new EncryptionLockedError();
  // An unpinned request would go to whichever account is open now.
  if (!patient && useAccountStore.getState().currentAccountId !== opened) throw new EncryptionLockedError();
  return loadKey();
}

/**
 * Encrypt entity data before sending to the server.
 * Returns the original data unchanged if E2EE is not enabled for the account. On an encrypted
 * account it never does: see `keyForWrite`.
 */
export async function maybeEncrypt(
  entityType: string,
  data: Record<string, any>,
  accountId: string,
  options: SealOptions = {},
): Promise<{ payload: Record<string, any>; encryptedPayload?: string; encryptionKeyVersion?: number }> {
  const keyData = await keyForWrite(accountId, options);
  if (!keyData) {
    return { payload: data };
  }
  const tier = await getAccountEncryptionTier(accountId);

  const { plainPayload, encryptedPayload } = await encryptForSync(
    entityType,
    data,
    keyData.key,
    tier,
    keyData.keyVersion,
  );

  return {
    payload: plainPayload,
    encryptedPayload,
    encryptionKeyVersion: encryptedPayload ? keyData.keyVersion : undefined,
  };
}

/**
 * Decrypt entity data received from the server.
 * Returns the data unchanged if there is no encrypted payload.
 *
 * A device that cannot decrypt (locked, no key) sees only nulls and placeholders
 * in the encrypted columns, so it keeps `local`'s value for each of them.
 */
export async function maybeDecrypt(
  entityType: string,
  data: Record<string, any>,
  accountId: string,
  local?: object | null,
): Promise<Record<string, any>> {
  const encryptedPayloadStr = data.encryptedPayload;
  if (!encryptedPayloadStr) {
    return data;
  }

  const store = getEncryptionStore();
  const state = store.getState();

  if (!state.isUnlocked) {
    return keepLocal(data, encryptedPayloadStr, local);
  }

  let keyData = state.getAccountKey(accountId);
  if (!keyData) {
    // Try fetching key
    await state.fetchAccountKey(accountId);
    keyData = store.getState().getAccountKey(accountId);
  }

  if (!keyData) {
    return keepLocal(data, encryptedPayloadStr, local);
  }

  try {
    return await decryptFromSync(entityType, data, encryptedPayloadStr, keyData.key);
  } catch {
    // Sealed by a key lost to a reset. One such row must not stop the pull of the whole account.
    return keepLocal(data, encryptedPayloadStr, local);
  }
}

function keepLocal(
  data: Record<string, any>,
  encryptedPayloadStr: string,
  local: object | null | undefined,
): Record<string, any> {
  markUnopened(data);
  if (!local) return data;
  let fields: object;
  try {
    fields = JSON.parse(encryptedPayloadStr).fields ?? {};
  } catch {
    return data;
  }
  const result = { ...data };
  markUnopened(result);
  for (const field of Object.keys(fields)) {
    const value = (local as Record<string, unknown>)[field];
    if (value !== undefined) result[field] = value;
  }
  return result;
}
