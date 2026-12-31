/**
 * The "invite your partner" line under the first-week steps. Not a step: someone who budgets alone
 * could never finish the list, so it does not count towards "all set".
 */
import type { AccountRole, AccountType } from '@budget/shared-types';

export interface PartnerAccountLike {
  id: string;
  type: AccountType;
  myRole: AccountRole;
}

/** Shown until an invitation was sent from this device or the user is already in someone's account. */
export function showPartnerInvite(accounts: readonly PartnerAccountLike[], invited: boolean): boolean {
  return !invited && !accounts.some((a) => a.type !== 'personal' && a.myRole !== 'owner');
}

/**
 * Where the line leads. A personal account cannot have members, so without a shared one of their own
 * the user creates it first; that screen then opens the invitation.
 */
export function partnerInviteRoute(accounts: readonly PartnerAccountLike[], currentAccountId: string | null): string {
  const own = accounts.filter((a) => a.type === 'shared' && a.myRole === 'owner');
  const target = own.find((a) => a.id === currentAccountId) ?? own[0];
  return target ? `/account/invite?accountId=${encodeURIComponent(target.id)}` : '/account/create?partner=1';
}
