/** Pull results whose ciphertext this device could not open. */
const unopened = new WeakSet<object>();
/** `type:id` of rows whose local copy holds every encrypted value (or the server has none). */
const readableRows = new Set<string>();

/** `maybeDecrypt` could not open this row's ciphertext. */
export function markUnopened(row: object): void {
  unopened.add(row);
}

export function isUnopened(row: object): boolean {
  return unopened.has(row);
}

/** Call once a pulled row is in the store: `pulled` is what `maybeDecrypt` returned for it. */
export function noteReadable(entityType: string, id: string, pulled: object): void {
  const key = `${entityType}:${id}`;
  if (unopened.has(pulled)) readableRows.delete(key);
  else readableRows.add(key);
}

/** A row created here, or checked against the server. */
export function markReadable(entityType: string, id: string): void {
  readableRows.add(`${entityType}:${id}`);
}

export function isRowReadable(entityType: string, id: string): boolean {
  return readableRows.has(`${entityType}:${id}`);
}
