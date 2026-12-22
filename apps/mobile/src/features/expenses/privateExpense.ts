import type { AccountType, Expense } from '@budget/shared-types';

/** What a hidden amount is drawn as. */
export const HIDDEN_AMOUNT = '••••';

/** Mirrors the server's `assertCanBePrivate`; trip accounts are left out because their rows are split. */
export function canMarkPrivate(accountType: AccountType | undefined, encryptionTier: number | null): boolean {
  // `null` = the tier is not known yet: offer nothing rather than a save the server refuses.
  return !!accountType && accountType !== 'personal' && accountType !== 'trip' && encryptionTier === 0;
}

/** Somebody else's private expense: the server already stripped it, the UI masks the amount. */
export function isHiddenExpense(
  expense: Pick<Expense, 'isPrivate' | 'userId'>,
  currentUserId: string | undefined,
): boolean {
  return !!expense.isPrivate && expense.userId !== currentUserId;
}
