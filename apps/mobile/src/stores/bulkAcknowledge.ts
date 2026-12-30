/**
 * After a bulk edit reached the server, which rows may stop being "pending" (ABA-1115). They used to stay
 * pending for good: every pull skipped them, and the next sync resent the whole old row over whatever
 * another device had changed since.
 */
interface Row {
  id: string;
  syncStatus: string;
  updatedAt?: Date | string;
}

/** Rows with nothing else to send: read BEFORE the bulk edit marks them pending. */
export function soleUnsentEdits(rows: Row[], ids: string[]): string[] {
  const wanted = new Set(ids);
  return rows.filter((r) => wanted.has(r.id) && r.syncStatus === 'synced').map((r) => r.id);
}

/** Of those, the ones not edited again (or removed) while the request was out. */
export function acknowledgeBulk(rowsNow: Row[], ids: string[], editedAt: Date): Set<string> {
  const candidates = new Set(ids);
  return new Set(
    rowsNow
      .filter(
        (r) =>
          candidates.has(r.id) &&
          r.syncStatus === 'pending' &&
          new Date(r.updatedAt ?? 0).getTime() === editedAt.getTime(),
      )
      .map((r) => r.id),
  );
}
