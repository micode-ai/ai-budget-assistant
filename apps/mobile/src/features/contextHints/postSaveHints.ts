import type { Category, ContextHintsResponse, Expense } from '@budget/shared-types';
import type { PostSaveHint } from './postSaveQueue';
import { liveSimilarPairs, similarPairsFor } from './similarCategoriesHint';
import { otherAccountFor, otherAccountSubject } from './otherAccountHint';

/**
 * The post-save deciders (wave 2): H3 "second account's first transaction → see all accounts" and
 * H5 "same merchant in the other category of a similar pair → merge". Both are decided AT SAVE TIME
 * from the session answer the device already holds (fetched before the save) plus the stores —
 * never from a server read issued after the save (the wave-1 H7 lesson). Pure: no React, no stores.
 */

/** The transaction just saved, as the save path knows it. */
export interface SavedTx {
  kind: 'expense' | 'income';
  accountId: string;
  /** The local id the store created; the store may later hold the row under its server id. */
  id: string;
  merchant?: string | null;
  categoryId?: string | null;
}

/** The merchant-rule key (`merchant-category-rules.md`). */
function merchantKey(name: string | null | undefined): string {
  return (name ?? '').trim().toLowerCase();
}

/**
 * H3. The answer must be stamped with the saved account; at least two accounts are counted; the
 * server knew no transaction in the saved account (so this save is its first) while another counted
 * account has some; and H3 was not already queued for that account this session. Subject = account.
 */
export function secondAccountFirstHint(
  saved: SavedTx,
  answer: ContextHintsResponse | null,
  counted: number,
  alreadyQueued: ReadonlySet<string>,
): PostSaveHint | null {
  if (!answer || !saved.accountId || answer.accountId !== saved.accountId) return null;
  if (counted < 2) return null;
  if (answer.currentAccountHasTransactions !== false) return null;
  if (answer.otherAccountsHaveTransactions !== true) return null;
  if (alreadyQueued.has(saved.accountId)) return null;
  return { id: 'secondAccountFirst', accountId: saved.accountId, subject: saved.accountId };
}

/**
 * H15 (ABA-948). An expense whose merchant the server lists as booked almost only on another
 * account the user can write to. Decided from the answer taken BEFORE the save, so the row just
 * saved is not part of the counts.
 */
export function likelyOtherAccountHint(
  saved: SavedTx,
  answer: ContextHintsResponse | null,
  accounts: Parameters<typeof otherAccountFor>[3],
): PostSaveHint | null {
  if (saved.kind !== 'expense') return null;
  const target = otherAccountFor(answer, saved.accountId, saved.merchant, accounts);
  if (!target) return null;
  return {
    id: 'likelyOtherAccount',
    accountId: saved.accountId,
    subject: otherAccountSubject(saved.accountId, target.merchantKey),
    expenseId: saved.id,
    merchant: target.merchant,
    targetAccountId: target.accountId,
    targetAccountName: target.accountName,
  };
}

/** The saved row in the store by any of its ids (the store may have re-keyed it to the server id). */
export function findSavedExpense<T extends { id: string; serverId?: string | null; clientId?: string | null; localId?: string | null; isDeleted?: boolean }>(
  expenses: readonly T[],
  id: string,
): T | null {
  return expenses.find((e) => !e.isDeleted && [e.id, e.serverId, e.clientId, e.localId].some((x) => !!x && x === id)) ?? null;
}

function sameCategory(id: string | null | undefined, c: Category): boolean {
  return !!id && (id === c.id || (!!c.clientId && id === c.clientId));
}

/**
 * H5. An expense with a merchant whose category is one side of a live similar pair (the server's H4
 * pairs, resolved to live local rows), when the same merchant key already sits in the OTHER side:
 * another live expense of this account (never the saved row, by any of its ids), or the pair's own
 * shared merchants. The first such pair in server order wins. Subject = the H4 pair subject, so a
 * merge done from either hint retires both.
 *
 * An encrypted account (`encryptionTier >= 1`) gets no pairs from the server, so this is null there.
 */
export function mergeAtSaveHint(
  saved: SavedTx,
  answer: ContextHintsResponse | null,
  live: Category[],
  expenses: Expense[],
): PostSaveHint | null {
  if (saved.kind !== 'expense' || !saved.categoryId) return null;
  const key = merchantKey(saved.merchant);
  if (!key) return null;
  const pairs = liveSimilarPairs(similarPairsFor(answer, saved.accountId), live);
  for (const p of pairs) {
    // The side the saved expense sits in; the sentence names the other one.
    let other: Category;
    if (sameCategory(saved.categoryId, p.source)) other = p.target;
    else if (sameCategory(saved.categoryId, p.target)) other = p.source;
    else continue;
    const shared = p.pair.sharedMerchants.some((m) => merchantKey(m) === key);
    const inOther =
      shared ||
      expenses.some(
        (e) =>
          !e.isDeleted &&
          (!e.accountId || e.accountId === saved.accountId) &&
          ![e.id, e.serverId, e.clientId].some((x) => !!x && x === saved.id) &&
          merchantKey(e.merchant) === key &&
          sameCategory(e.categoryId, other),
      );
    if (!inOther) continue;
    return {
      id: 'mergeAtSave',
      accountId: saved.accountId,
      subject: p.subject,
      // Local ids: the merge sheet looks them up in the category store.
      pair: { sourceId: p.source.id, targetId: p.target.id },
      merchant: (saved.merchant ?? '').trim(),
      otherCategoryId: other.id,
    };
  }
  return null;
}

/** A queued H5 may be drawn only while both categories of its pair are still live in the store. */
export function mergeAtSaveDrawable(h: PostSaveHint, live: readonly Category[]): boolean {
  if (h.id !== 'mergeAtSave') return true;
  const has = (id: string) => live.some((c) => !c.isDeleted && c.id === id);
  return has(h.pair.sourceId) && has(h.pair.targetId) && has(h.otherCategoryId);
}

export interface OpenSecondAccountFirstDeps {
  dismiss: (id: 'secondAccountFirst', subject: string) => void;
  markVisited: (ids: string[]) => void;
  push: (href: string) => void;
}

/** H3's action, as H2's: opening the screen completes it (dismissed, feature visited, screen opened). */
export function openSecondAccountFirstHint(
  accountId: string,
  featureId: string,
  route: string,
  deps: OpenSecondAccountFirstDeps,
): void {
  deps.dismiss('secondAccountFirst', accountId);
  deps.markVisited([featureId]);
  deps.push(route);
}
