import type { AccountRole, ContextHintsResponse, TripStatus } from '@budget/shared-types';

/**
 * H15 (ABA-948) — "this merchant usually goes to another account". Decided from the server's
 * `otherAccountMerchants` (merchants booked almost only on another account the user can write to)
 * for an expense of the CURRENT account. Pure: no React, no stores.
 */

export interface OtherAccountTarget {
  /** The merchant as the user typed it on this expense. */
  merchant: string;
  merchantKey: string;
  accountId: string;
  accountName: string;
}

/** The merchant-rule key (`merchant-category-rules.md`). */
export function merchantKeyOf(name: string | null | undefined): string {
  return (name ?? '').trim().toLowerCase();
}

/**
 * Dismissal subject: the account the expense sits in plus the merchant, so "it's right here" on the
 * personal account never silences the same merchant saved by mistake on a third account.
 */
export function otherAccountSubject(accountId: string, merchantKey: string): string {
  return `${accountId}:${merchantKey}`;
}

/**
 * Where an expense of `merchant`, saved on `accountId`, probably belongs — or `null`. The answer must
 * be stamped with `accountId`, and the target must still be one of the user's accounts they can
 * write to (a role change or a left account since the answer retires it). The local account name is
 * preferred: the user may have renamed it since the answer.
 */
export function otherAccountFor(
  answer: ContextHintsResponse | null,
  accountId: string | null,
  merchant: string | null | undefined,
  accounts: readonly { id: string; name: string; myRole: AccountRole; tripStatus?: TripStatus }[],
): OtherAccountTarget | null {
  if (!answer || !accountId || answer.accountId !== accountId) return null;
  const key = merchantKeyOf(merchant);
  if (!key) return null;
  const hit = (answer.otherAccountMerchants ?? []).find((m) => m.merchantKey === key);
  if (!hit || hit.accountId === accountId) return null;
  const target = accounts.find((a) => a.id === hit.accountId);
  if (!target || target.myRole === 'viewer' || target.tripStatus === 'archived') return null;
  return {
    merchant: (merchant ?? '').trim(),
    merchantKey: key,
    accountId: target.id,
    accountName: target.name || hit.accountName,
  };
}

type Translate = (key: string, opts?: Record<string, unknown>) => string;

export interface MoveToSuggestedDeps {
  move: (expenseId: string, targetAccountId: string) => Promise<void>;
  alert: (title: string, message: string) => void;
  errorKey: (e: unknown) => string;
  t: Translate;
}

/**
 * The hint's action: move the expense through the normal move path (`expenseStore.moveExpense`,
 * server-authoritative), then say where it went. Resolves `true` when moved. Acting does NOT write
 * the dismissal ledger: the next time the same merchant lands on the wrong account the hint must
 * fire again — only "✕ it's right here" retires it.
 */
export async function moveToSuggestedAccount(
  expenseId: string,
  target: Pick<OtherAccountTarget, 'accountId' | 'accountName'>,
  deps: MoveToSuggestedDeps,
): Promise<boolean> {
  try {
    await deps.move(expenseId, target.accountId);
    deps.alert(deps.t('expenseDetail.moveSuccessTitle'), deps.t('expenseDetail.moveSuccess', { account: target.accountName }));
    return true;
  } catch (e) {
    deps.alert(deps.t('common.error'), deps.t(deps.errorKey(e), { account: target.accountName }));
    return false;
  }
}
