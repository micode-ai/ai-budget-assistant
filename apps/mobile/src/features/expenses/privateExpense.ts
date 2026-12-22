import type { AccountType, Expense } from '@budget/shared-types';

/** What a hidden amount is drawn as. */
export const HIDDEN_AMOUNT = '••••';

/** Mirrors the server's `assertCanBePrivate`; trip accounts are left out because their rows are split. */
export function canMarkPrivate(accountType: AccountType | undefined, encryptionTier: number | null): boolean {
  // `null` = the tier is not known yet: offer nothing rather than a save the server refuses.
  return !!accountType && accountType !== 'personal' && accountType !== 'trip' && encryptionTier === 0;
}

/**
 * Whether the form shows the private switch and sends its value. While the tier is still loading a
 * resumed private draft keeps its flag: dropping it would publish the expense to the other members,
 * whereas a wrong guess is only a save the server refuses.
 */
export function keepsPrivateChoice(offer: PrivateOffer, isPrivate: boolean): boolean {
  return offer === 'yes' || (offer === 'loading' && isPrivate);
}

export type PrivateOffer = 'yes' | 'no' | 'loading';

export function privateOffer(
  accountType: AccountType | undefined,
  encryptionTier: number | null,
  hasAccountKey: boolean,
): PrivateOffer {
  if (canMarkPrivate(accountType, encryptionTier)) return 'yes';
  // An account key means the account is encrypted, so its tier is never requested.
  const pending = encryptionTier === null && !hasAccountKey;
  return pending && accountType !== 'personal' && accountType !== 'trip' ? 'loading' : 'no';
}

/** Somebody else's private expense: the server already stripped it, the UI masks the amount. */
export function isHiddenExpense(
  expense: Pick<Expense, 'isPrivate' | 'userId'>,
  currentUserId: string | undefined,
): boolean {
  return !!expense.isPrivate && expense.userId !== currentUserId;
}
