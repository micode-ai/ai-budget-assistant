import type { Currency, AccountType, AccountRole, InvitationStatus, TripStatus, SettleMethod } from './primitives';
import type { User } from './user';

export interface Account {
  id: string;
  name: string;
  type: AccountType;
  currencyCode: Currency;
  ownerId: string;
  icon?: string;
  isActive: boolean;
  /** Set on an archived account: read-only and out of every picker until unarchived. */
  archivedAt?: string | null;
  tripStartDate?: string;
  tripEndDate?: string;
  tripStatus?: TripStatus;
  /** 1..31, or null/undefined for the calendar month. See the financial-month util. */
  monthAnchorDay?: number | null;
  /** Expense categories this account counts as fixed costs (ABA-777); absent = none. */
  fixedCategoryIds?: string[];
  createdAt: Date;
  updatedAt: Date;
}

/** A live offer to hand an account over to another member. */
export interface OwnershipTransferSummary {
  accountId: string;
  accountName: string;
  fromUserId: string;
  fromUserName: string;
  toUserId: string;
  toUserName: string;
  expiresAt: string;
}

export interface AccountMember {
  id: string;
  accountId: string;
  userId: string;
  role: AccountRole;
  joinedAt: Date;
  paymentMethod?: SettleMethod;
  paymentHandle?: string;
  user?: Pick<User, 'id' | 'name' | 'email'>;
}

export interface AccountInvitation {
  id: string;
  accountId: string;
  invitedBy: string;
  invitedEmail?: string;
  invitedUserId?: string;
  inviteCode: string;
  role: AccountRole;
  status: InvitationStatus;
  expiresAt: Date;
  acceptedBy?: string;
  createdAt: Date;
}

/** A deleted account its owner can still restore (`GET /accounts/deleted`). */
export interface DeletedAccountSummary {
  id: string;
  name: string;
  type: AccountType;
  icon?: string | null;
  currencyCode: Currency;
  deletedAt: string;
  restorableUntil: string;
  /** Rounded up, at least 1. */
  daysLeft: number;
}
