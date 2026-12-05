import type { ContextHintsResponse } from '@budget/shared-types';
import type { HintCandidate } from './hintTypes';

/**
 * H2 — "This account only." under the home month total. A candidate only when the hints response
 * was answered for THIS account (a response for the previous account never decides), at least two
 * accounts are counted, and another counted account had activity in the range. Read-only: viewers
 * and archived trips still see it. Subject = the account id, so ✕ silences it for this account only.
 */
export function homeTotalHint(
  data: ContextHintsResponse | null,
  counted: number,
  accountId: string | null,
): HintCandidate | null {
  if (!data || !accountId || data.accountId !== accountId) return null;
  if (counted < 2) return null;
  if (!data.otherAccountsActive) return null;
  return { id: 'homeTotalOneAccount', slot: 'homeTotal', subject: accountId, write: false };
}

/**
 * Whether H2 is decided for this render — "For you" waits on it, so it knows before it picks
 * whether H2 will take `all-accounts`. With fewer than two counted accounts H2 can never show, so
 * there is nothing to wait for; otherwise the hints load must be over (answered or failed).
 */
export function homeTotalHintDecided(counted: number, hintsSettled: boolean): boolean {
  return counted < 2 || hintsSettled;
}

export interface OpenHomeTotalHintDeps {
  dismiss: (id: 'homeTotalOneAccount', subject: string) => void;
  markVisited: (ids: string[]) => void;
  push: (href: string) => void;
}

/**
 * H2's action. A navigation-only hint, so opening the screen IS completing it: the subject is
 * dismissed, the feature counts as opened (as from "For you"), then the screen opens.
 */
export function openHomeTotalHint(
  accountId: string,
  featureId: string,
  route: string,
  deps: OpenHomeTotalHintDeps,
): void {
  deps.dismiss('homeTotalOneAccount', accountId);
  deps.markVisited([featureId]);
  deps.push(route);
}
