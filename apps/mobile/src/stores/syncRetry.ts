import { Platform } from 'react-native';

/**
 * Whether a failed push is worth trying again on the next sync (ABA-749, ABA-754):
 * no response at all (offline), a timeout, a rate limit or a server error. Any
 * other 4xx is the server refusing this row for good — no retry would change it.
 * Shared by the expense and income retry paths so both decide alike.
 */
/** A row younger than this may still be on its way in its first push. */
export const FIRST_PUSH_MS = 60_000;

/**
 * Unsent rows the store does not hold: those of other accounts and, for expenses, planned ones. The
 * pending chip counts them, and a pass over the store alone left them unsent for good.
 */
export async function unsentOutsideStore<T extends { id: string }>(
  inStore: { id: string }[],
  load: (before: number) => Promise<T[]>,
): Promise<T[]> {
  if (Platform.OS === 'web') return [];
  try {
    const known = new Set(inStore.map((r) => r.id));
    return (await load(Date.now() - FIRST_PUSH_MS)).filter((r) => !known.has(r.id));
  } catch (e) {
    console.warn('[sync] unsent rows unreadable:', e instanceof Error ? e.message : String(e));
    return [];
  }
}

export function isRetriableSyncError(e: unknown): boolean {
  const status = (e as { status?: unknown } | null)?.status;
  if (typeof status !== 'number') return true;
  // The owner can still restore or unarchive the account, so the row waits instead of being let go.
  const code = (e as { code?: unknown }).code;
  if (code === 'ACCOUNT_DELETED' || code === 'ACCOUNT_ARCHIVED') return true;
  return status >= 500 || status === 401 || status === 408 || status === 429;
}
