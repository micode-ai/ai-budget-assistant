import type { LinkSaveResult, NewExpenseTarget } from '@/hooks/useExpenseLink';
import { attributeNewExpense } from '@/features/children/attributeNewExpense';
import { waitForServerCreate } from './waitForServerCreate';

/** Generous: the create may carry a receipt photo. An offline create fails at once, not by timeout. */
const CREATE_TIMEOUT_MS = 60_000;

interface NewExpenseLinks {
  expenseId: string;
  date: Date;
  childIds: string[];
  childrenLabel: string;
  childrenFailed: string;
  /** Car, pet and utility reading: online-only, so they need the expense on the server first. */
  drafts: { name: string; save: (target: NewExpenseTarget) => Promise<LinkSaveResult> }[];
}

/**
 * Everything the create form hangs on the expense it has just saved (ABA-1082). The form is already
 * closed, so nothing here blocks the user and nothing may fail silently: `failed` names each part
 * that was not saved. `offers` are the follow-up questions (move the insurance date).
 */
export async function attachNewExpenseLinks(links: NewExpenseLinks): Promise<{ failed: string[]; offers: (() => void)[] }> {
  const failed: string[] = [];
  const offers: (() => void)[] = [];

  // Started first and on its own: on a phone it is written to SQLite and works offline.
  const children =
    links.childIds.length > 0
      ? attributeNewExpense(links.expenseId, links.childIds).catch((e) => {
          console.warn('[children] new expense not attributed:', e instanceof Error ? e.message : String(e));
          failed.push(`${links.childrenLabel}: ${links.childrenFailed}`);
        })
      : undefined;

  if (links.drafts.length > 0) {
    const serverId = await waitForServerCreate(links.expenseId, CREATE_TIMEOUT_MS);
    for (const { name, save } of links.drafts) {
      const result = await save({ serverId, date: links.date });
      if (!result.ok) failed.push(`${name}: ${result.message}`);
      else if (result.after) offers.push(result.after);
    }
  }
  await children;
  return { failed, offers };
}
