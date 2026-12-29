import { useCallback, useEffect, useState } from 'react';

export type ExpenseLinkStatus = 'loading' | 'ready' | 'failed';

/** What saving an online-only link did. `after` is a follow-up offer to show once the form is done. */
export type LinkSaveResult = { ok: true; after?: () => void } | { ok: false; message: string };

export const errorStatus = (e: unknown): number | undefined => (e as { status?: number } | null)?.status;

/**
 * One online-only record hanging off an expense (car cost, pet cost, utility reading): there is no
 * SQLite mirror, so it is fetched when the form opens. A failed load is `failed`, never "no link" —
 * a form that drew it as empty would let a save overwrite what it could not see. A 404 is an
 * expense the server has not received yet, which cannot carry a link.
 */
export function useExpenseLink<T>(expenseId: string, fetchLink: (id: string) => Promise<T | null>, label: string) {
  const [link, setLink] = useState<T | null>(null);
  const [status, setStatus] = useState<ExpenseLinkStatus>('loading');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setLink(null);
    setStatus('loading');
    fetchLink(expenseId)
      .then((r) => {
        if (cancelled) return;
        setLink(r);
        setStatus('ready');
      })
      .catch((err) => {
        if (cancelled) return;
        console.warn(`${label} unavailable`, err);
        setStatus(errorStatus(err) === 404 ? 'ready' : 'failed');
      });
    return () => {
      cancelled = true;
    };
    // fetchLink is a module-level function at every call site.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expenseId, attempt]);

  const reload = useCallback(() => setAttempt((n) => n + 1), []);
  return { link, setLink, status, reload };
}
