import type { AccountRole } from '@budget/shared-types';

/**
 * Accounts an expense can be moved into: every account the caller can write
 * to (not a viewer) except the one the expense already lives in. The same
 * rule `app/expense/[id].tsx` applies inline for the phone; the server
 * re-checks membership and role of the TARGET regardless.
 */
export function getMoveTargets<T extends { id: string; myRole: AccountRole }>(
  accounts: T[],
  currentAccountId: string | null,
): T[] {
  return accounts.filter((a) => a.id !== currentAccountId && a.myRole !== 'viewer');
}

/**
 * The i18n key explaining a failed move. The server answers 409 EXPENSE_ALREADY_IN_TARGET when
 * the target account already holds the same bank transaction (same externalRef) — retrying
 * cannot help, so it gets its own message; anything else is the generic retry prompt.
 */
export function moveErrorMessageKey(error: unknown): 'expenseDetail.moveAlreadyInTarget' | 'expenseDetail.moveError' {
  const code = (error as { code?: unknown } | null)?.code;
  return code === 'EXPENSE_ALREADY_IN_TARGET' ? 'expenseDetail.moveAlreadyInTarget' : 'expenseDetail.moveError';
}
