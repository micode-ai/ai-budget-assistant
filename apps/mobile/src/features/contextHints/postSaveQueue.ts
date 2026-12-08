import { hintKey } from './hintTypes';

/**
 * The session post-save queue (wave 2): a hint decided at save time (H3 `secondAccountFirst`,
 * H5 `mergeAtSave`) is queued here and drawn by the landing screen the user returns to (home or
 * transactions) — never by the save form itself. Pure: the store (`contextHintStore`) holds the item.
 *
 * Not persisted: a queued item lives until a landing screen claims it, another save replaces it,
 * an account switch clears it, or the session ends (`reset`).
 */

export type PostSaveHint =
  | { id: 'secondAccountFirst'; accountId: string; subject: string }
  | {
      id: 'mergeAtSave';
      accountId: string;
      subject: string;
      pair: { sourceId: string; targetId: string };
      merchant: string;
      otherCategoryId: string;
    }
  | {
      /** H15 (ABA-948). Subject = `otherAccountSubject(accountId, merchantKey)`. */
      id: 'likelyOtherAccount';
      accountId: string;
      subject: string;
      /** The id the save path created; the store may hold the row under its server id later. */
      expenseId: string;
      merchant: string;
      targetAccountId: string;
      targetAccountName: string;
    };

/** The screens that may draw a post-save hint. */
export type Landing = 'home' | 'transactions';

/**
 * Whether the queued item may be drawn now: only by a FOCUSED landing screen, and only for the
 * account it was decided for (an item queued for A is never drawn on B).
 */
export function claimPostSave(
  q: PostSaveHint | null,
  currentAccountId: string | null,
  focused: boolean,
): PostSaveHint | null {
  if (!q || !focused || !currentAccountId) return null;
  return q.accountId === currentAccountId ? q : null;
}

/**
 * What to put back in the queue when a landing screen lets go of an item it claimed (blur, unmount
 * — the phone/desktop swap at 1024 — or a silencer that appeared right after the claim): the item
 * itself when it was never drawn AND nothing newer was queued since the claim (the claim emptied
 * the queue, so anything in it now is newer); otherwise nothing. A drawn item is consumed.
 */
export function releaseClaimedPostSave(
  claimed: PostSaveHint | null,
  drawn: boolean,
  queuedNow: PostSaveHint | null,
): PostSaveHint | null {
  if (!claimed || drawn || queuedNow) return null;
  return claimed;
}

/**
 * Whether the user already retired a queued item: its own key, and for H5 also the H4 key of the
 * same pair (a ✕ on "these two categories look alike" covers the merge offer at save time too).
 * A retired item is never claimed and never put back.
 */
export function postSaveDismissed(h: PostSaveHint, dismissed: ReadonlySet<string>): boolean {
  if (dismissed.has(hintKey(h.id, h.subject))) return true;
  return h.id === 'mergeAtSave' && dismissed.has(hintKey('similarCategories', h.subject));
}
