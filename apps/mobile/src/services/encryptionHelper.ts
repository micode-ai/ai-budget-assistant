/**
 * Convenience wrappers around encryptionMiddleware + encryptionStore
 * for use in data stores. These helpers check whether E2EE is enabled
 * for the current account and encrypt/decrypt accordingly.
 */
import { markUnopened } from './readableRows';
import type { EncryptionTier } from '@budget/shared-types';
import { encryptForSync, decryptFromSync } from './encryptionMiddleware';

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

export async function getAccountEncryptionTier(accountId: string): Promise<EncryptionTier> {
  const cached = tierCache.get(accountId);
  if (cached && Date.now() - cached.ts < TIER_CACHE_TTL) {
    return cached.tier;
  }
  const store = getEncryptionStore();
  const tier = await store.getState().getAccountTier(accountId);
  tierCache.set(accountId, { tier, ts: Date.now() });
  return tier;
}

/** Record a tier just read from the server, so the next encryption does not ask again. */
export function setTierCache(accountId: string, tier: EncryptionTier) {
  tierCache.set(accountId, { tier, ts: Date.now() });
}

export function clearTierCache(accountId?: string) {
  if (accountId) {
    tierCache.delete(accountId);
  } else {
    tierCache.clear();
  }
}

/**
 * Encrypt entity data before sending to the server.
 * Returns the original data unchanged if E2EE is not enabled for the account.
 */
export async function maybeEncrypt(
  entityType: string,
  data: Record<string, any>,
  accountId: string,
): Promise<{ payload: Record<string, any>; encryptedPayload?: string; encryptionKeyVersion?: number }> {
  const store = getEncryptionStore();
  const state = store.getState();

  if (!state.isUnlocked) {
    return { payload: data };
  }

  const keyData = state.getAccountKey(accountId);
  if (!keyData) {
    return { payload: data };
  }

  const tier = await getAccountEncryptionTier(accountId);
  if (tier === 0) {
    return { payload: data };
  }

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

  return decryptFromSync(entityType, data, encryptedPayloadStr, keyData.key);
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
