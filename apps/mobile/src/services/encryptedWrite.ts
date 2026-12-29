/**
 * What an encrypted account may put into a write request beside its ciphertext.
 */
import { ENCRYPTION_FIELDS } from '@budget/shared-utils';
import { api } from './api';
import { EncryptionLockedError, keyForWrite, maybeDecrypt, maybeEncrypt, type SealOptions } from './encryptionHelper';
import { isRowReadable, isUnopened, markReadable } from './readableRows';

/**
 * Stored by the server where a name is required. Unique per row (tags and categories
 * are unique on their name) and within the tag limit of 30 characters.
 */
export function encryptedName(id: string): string {
  return `enc:${id.replace(/-/g, '').slice(0, 26)}`;
}

/** The row as `maybeEncrypt` reads it: an expense's location is three encrypted fields. */
export function encryptionSource(row: object): Record<string, any> {
  const source = row as Record<string, any>;
  if (!source.location) return source;
  return {
    ...source,
    locationName: source.location.name,
    locationLat: source.location.lat,
    locationLng: source.location.lng,
  };
}

const isBlank = (v: unknown) => v === undefined || v === null || v === '' || v === 0;

/**
 * The values to seal for an expense or income, with nothing the device never opened missing.
 *
 * A row pulled while the device was locked holds `0` and blanks where the ciphertext has values. A
 * payload replaces the stored one, so sealing those would erase the only copy (ABA-1064). Unless
 * the row is known to be readable, each blank is filled from the server's ciphertext. Throws when
 * the server cannot be asked: the caller then keeps the change pending.
 */
export async function withSealedValues(
  entityType: string,
  source: Record<string, any>,
  id: string,
  accountId: string,
  keepLocation = false,
  options: SealOptions = {},
): Promise<Record<string, any>> {
  if (entityType !== 'expense' && entityType !== 'income') return source;
  if (isRowReadable(entityType, id) || !(await keyForWrite(accountId, options))) return source;

  let stored: Record<string, any>;
  try {
    stored = await (entityType === 'expense'
      ? api.getExpense(id, { accountId })
      : api.getIncome(id, { accountId }));
  } catch (e) {
    // Not on the server yet: this device made the row.
    if ((e as { status?: number } | null)?.status === 404) return source;
    throw e;
  }
  const sealed = stored?.encryptedPayload
    ? Object.keys(JSON.parse(stored.encryptedPayload).fields ?? {})
    : [];
  const missing = sealed.filter((f) => isBlank(source[f]) && !(keepLocation && f.startsWith('location')));
  if (missing.length === 0) {
    markReadable(entityType, id);
    return source;
  }
  const opened = await maybeDecrypt(entityType, stored, accountId);
  // Sealing the blanks would replace values this device cannot see.
  if (isUnopened(opened)) throw new EncryptionLockedError();
  return { ...source, ...Object.fromEntries(missing.map((f) => [f, opened[f]])) };
}

/**
 * Sends an edit. When it touches an encrypted field, the request carries a payload
 * built from the whole merged row (it replaces the stored one) and no readable
 * value for any field in it. Otherwise `updates` go as they are.
 */
export async function sendUpdate<T>(
  entityType: string,
  updates: object,
  row: object & { id: string },
  accountId: string,
  send: (body: any) => Promise<T>,
  options: SealOptions = {},
): Promise<T> {
  const config = ENCRYPTION_FIELDS[entityType];
  const fields = config ? [...config.tier1, ...config.tier2] : [];
  const touched = Object.keys(updates).some(
    (k) => fields.includes(k) || (k === 'location' && fields.includes('locationName')),
  );
  if (!touched || !(await keyForWrite(accountId, options))) return send(updates);

  const source = await withSealedValues(
    entityType,
    encryptionSource(row),
    row.id,
    accountId,
    Object.keys(updates).includes('location'),
    options,
  );
  // A name this device never decrypted: a payload built from this row would seal the
  // placeholder over the real values. The server prunes what the edit changes.
  if (typeof source.name === 'string' && source.name.startsWith('enc:')) return send(updates);
  const data = Object.fromEntries(fields.map((f) => [f, source[f]]));
  return maybeEncrypt(entityType, data, accountId, options).then(
    ({ payload, encryptedPayload, encryptionKeyVersion }) => {
      if (!encryptedPayload) return send(updates);
      const body: Record<string, any> = { ...updates, encryptedPayload, encryptionKeyVersion };
      for (const f of fields) {
        if (f.startsWith('location') || data[f] == null || payload[f] === data[f]) continue;
        body[f] = f === 'name' ? encryptedName(row.id) : payload[f];
      }
      if (body.location) {
        body.location = {
          lat: payload.locationLat,
          lng: payload.locationLng,
          name: payload.locationName ?? undefined,
        };
      }
      return send(body);
    },
  );
}
