/**
 * Keeps a row's E2EE ciphertext in step with its plaintext columns on an update. The client overlays
 * the decrypted values on the row, so a ciphertext left behind by a write brings the old value back.
 */

interface StoredCipher {
  encryptedPayload?: string | null;
  encryptionKeyVersion?: number | null;
}

interface IncomingCipher {
  encryptedPayload?: string | null;
  encryptionKeyVersion?: number | null;
}

function sameValue(stored: unknown, incoming: unknown): boolean {
  if (typeof incoming === 'number') return stored != null && Number(stored) === incoming;
  return (stored ?? '') === (incoming ?? '');
}

/**
 * The names in `fields` this write actually changes. Edit forms re-send unchanged values (and, without
 * the key, the placeholder of an encrypted number), so presence alone does not mean a change.
 */
export function changedFields(stored: object, incoming: object, fields: readonly string[]): string[] {
  const before = stored as Record<string, unknown>;
  const after = incoming as Record<string, unknown>;
  return fields.filter((f) => after[f] !== undefined && !sameValue(before[f], after[f]));
}

/**
 * The ciphertext columns to write along with an update:
 * - the client sent a payload: it replaces the stored one;
 * - no payload: the changed fields are removed from the stored one, the others stay readable;
 * - nothing changed or nothing stored: no columns.
 */
export function cipherColumns(
  stored: StoredCipher,
  incoming: IncomingCipher,
  changed: readonly string[],
): { encryptedPayload?: string | null; encryptionKeyVersion?: number | null } {
  if (incoming.encryptedPayload) {
    return {
      encryptedPayload: incoming.encryptedPayload,
      encryptionKeyVersion: incoming.encryptionKeyVersion ?? null,
    };
  }
  if (!stored.encryptedPayload || changed.length === 0) return {};

  const cleared = { encryptedPayload: null, encryptionKeyVersion: null };
  let payload: { fields?: Record<string, unknown> };
  try {
    payload = JSON.parse(stored.encryptedPayload);
  } catch {
    return cleared;
  }
  if (!payload?.fields) return cleared;

  const fields = { ...payload.fields };
  if (!changed.some((f) => f in fields)) return {};
  for (const f of changed) delete fields[f];
  if (Object.keys(fields).length === 0) return cleared;
  return {
    encryptedPayload: JSON.stringify({ ...payload, fields }),
    encryptionKeyVersion: stored.encryptionKeyVersion ?? null,
  };
}
