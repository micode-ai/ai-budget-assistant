import { useExpenseStore } from '@/stores/expenseStore';

/** Default wait for a just-saved expense to reach the server. */
export const SERVER_CREATE_TIMEOUT_MS = 20_000;

/**
 * Resolves with the server PK once the fire-and-forget create of `expenseId`
 * has landed (the row gained a `serverId`), or `null` if it failed (back to
 * `pending`), the row is gone, or the wait timed out.
 *
 * `addExpense` returns as soon as the row is in SQLite / the store; the
 * `POST /expenses` (with the receipt image) is still in flight. Any REST call
 * that addresses the new expense — `PUT /expenses/:id/children`,
 * `PUT /vehicles/:id/fuel-logs/:expenseId` — 404s until it lands, so it must
 * wait here first. Works on native and web alike: both mark the row `synced`
 * while the push runs, set `serverId` on success and revert to `pending` on
 * failure.
 */
export function waitForServerCreate(
  expenseId: string,
  timeoutMs: number = SERVER_CREATE_TIMEOUT_MS,
): Promise<string | null> {
  return new Promise((resolve) => {
    const settled = (): string | null | undefined => {
      const e = useExpenseStore.getState().expenses.find((x) => x.id === expenseId);
      if (!e) return null;
      if (e.serverId) return e.serverId;
      if (e.syncStatus === 'pending' || e.syncStatus === 'error') return null;
      return undefined;
    };
    const now = settled();
    if (now !== undefined) {
      resolve(now);
      return;
    }
    let done = false;
    const finish = (value: string | null) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      unsubscribe();
      resolve(value);
    };
    const unsubscribe = useExpenseStore.subscribe(() => {
      const v = settled();
      if (v !== undefined) finish(v);
    });
    const timer = setTimeout(() => finish(null), timeoutMs);
  });
}
