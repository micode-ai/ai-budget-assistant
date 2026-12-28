import type { ConvertRowKind, ConvertToTransferDto, ConvertToTransferPreview } from '@budget/shared-types';
import type {
  Account,
  AccountMember,
  AccountRole,
  AccountInvitation,
  AccountTransfer,
  DeletedAccountSummary,
  OwnershipTransferSummary,
} from '@budget/shared-types';
import type {
  CreateAccountDto,
  UpdateAccountDto,
  CreateInvitationDto,
  CreateAccountTransferDto,
  UpdateAccountTransferDto,
  AccountTransferResponse,
} from '@budget/shared-types';
import { httpClient } from './http-client';

export interface RemovedAccount {
  id: string;
  name: string;
  ownerName: string;
  restorableUntil: string;
}

export interface MyInvitation {
  id: string;
  accountId: string;
  accountName: string;
  accountType: string;
  inviterName: string;
  role: string;
  createdAt: string;
}

export const accountsApi = {
  getAccounts() {
    return httpClient.request<Account[]>('/accounts');
  },

  createAccount(dto: CreateAccountDto) {
    return httpClient.request<Account>('/accounts', {
      method: 'POST',
      body: JSON.stringify(dto),
    });
  },

  /**
   * Marks or unmarks one expense category as a fixed cost (ABA-777). The server
   * resolves a device id or a server id and returns the whole new list.
   */
  setCategoryFixed(accountId: string, categoryId: string, fixed: boolean) {
    return httpClient.request<{ fixedCategoryIds: string[] }>(`/accounts/${accountId}/fixed-categories`, {
      method: 'PUT',
      body: JSON.stringify({ categoryId, fixed }),
    });
  },

  updateAccount(id: string, dto: UpdateAccountDto) {
    return httpClient.request<Account>(`/accounts/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(dto),
    });
  },

  deleteAccount(id: string) {
    return httpClient.request<void>(`/accounts/${id}`, { method: 'DELETE' });
  },

  getArchivedAccounts() {
    return httpClient.request<(Account & { myRole: AccountRole })[]>('/accounts/archived', {
      skipAccountScope: true,
    });
  },

  archiveAccount(id: string) {
    return httpClient.request<void>(`/accounts/${id}/archive`, { method: 'POST' });
  },

  unarchiveAccount(id: string) {
    return httpClient.request<void>(`/accounts/${id}/unarchive`, { method: 'POST' });
  },

  getDeletedAccounts() {
    return httpClient.request<DeletedAccountSummary[]>('/accounts/deleted');
  },

  /** Accounts someone else deleted that I am still a member of. */
  getRemovedAccounts() {
    return httpClient.request<RemovedAccount[]>('/accounts/removed', { skipAccountScope: true });
  },

  restoreAccount(id: string) {
    return httpClient.request<Account>(`/accounts/${id}/restore`, { method: 'POST' });
  },

  /** Open handover offers where I am the owner or the recipient. */
  getOwnershipTransfers() {
    return httpClient.request<OwnershipTransferSummary[]>('/accounts/ownership-transfers', {
      skipAccountScope: true,
    });
  },

  offerOwnership(accountId: string, memberId: string) {
    return httpClient.request<void>(`/accounts/${accountId}/ownership-transfer`, {
      method: 'POST',
      body: JSON.stringify({ memberId }),
    });
  },

  /** The owner cancels, or the recipient declines. */
  withdrawOwnershipOffer(accountId: string) {
    return httpClient.request<void>(`/accounts/${accountId}/ownership-transfer`, { method: 'DELETE' });
  },

  acceptOwnership(accountId: string) {
    return httpClient.request<void>(`/accounts/${accountId}/ownership-transfer/accept`, { method: 'POST' });
  },

  getMembers(accountId: string) {
    return httpClient.request<AccountMember[]>(`/accounts/${accountId}/members`);
  },

  updateMemberRole(accountId: string, memberId: string, role: string) {
    return httpClient.request<AccountMember>(`/accounts/${accountId}/members/${memberId}`, {
      method: 'PATCH',
      body: JSON.stringify({ role }),
    });
  },

  removeMember(accountId: string, memberId: string) {
    return httpClient.request<void>(`/accounts/${accountId}/members/${memberId}`, {
      method: 'DELETE',
    });
  },

  leaveAccount(accountId: string) {
    return httpClient.request<void>(`/accounts/${accountId}/leave`, { method: 'POST' });
  },

  createInvitation(accountId: string, dto: CreateInvitationDto) {
    return httpClient.request<AccountInvitation>(`/accounts/${accountId}/invitations`, {
      method: 'POST',
      body: JSON.stringify(dto),
    });
  },

  getInvitations(accountId: string) {
    return httpClient.request<AccountInvitation[]>(`/accounts/${accountId}/invitations`);
  },

  cancelInvitation(accountId: string, invitationId: string) {
    return httpClient.request<void>(`/accounts/${accountId}/invitations/${invitationId}`, {
      method: 'DELETE',
    });
  },

  acceptInvitation(inviteCode: string) {
    return httpClient.request<{ member: AccountMember; account: Account }>('/accounts/invitations/accept', {
      method: 'POST',
      body: JSON.stringify({ inviteCode }),
    });
  },

  declineInvitation(inviteCode: string) {
    return httpClient.request<AccountInvitation>('/accounts/invitations/decline', {
      method: 'POST',
      body: JSON.stringify({ inviteCode }),
    });
  },

  getMyInvitations() {
    return httpClient.request<MyInvitation[]>('/accounts/invitations/mine');
  },

  respondToInvitation(id: string, action: 'accept' | 'decline') {
    return httpClient.request<{ member: AccountMember; account: Account } | AccountInvitation>(
      `/accounts/invitations/${id}/respond`,
      { method: 'PATCH', body: JSON.stringify({ action }) },
    );
  },

  getAccountTransfers() {
    return httpClient.request<AccountTransferResponse[]>('/account-transfers');
  },

  createAccountTransfer(data: CreateAccountTransferDto) {
    return httpClient.request<AccountTransferResponse>('/account-transfers', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  updateAccountTransfer(id: string, data: UpdateAccountTransferDto) {
    return httpClient.request<AccountTransferResponse>(`/account-transfers/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  getConvertPreview(kind: ConvertRowKind, rowId: string, otherAccountId: string) {
    const query = new URLSearchParams({ kind, rowId, otherAccountId }).toString();
    return httpClient.request<ConvertToTransferPreview>(`/account-transfers/convert/preview?${query}`);
  },

  convertToTransfer(data: ConvertToTransferDto) {
    return httpClient.request<AccountTransferResponse>('/account-transfers/convert', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  undoTransferConversion(id: string) {
    return httpClient.request<{ success: boolean }>(`/account-transfers/${id}/undo-conversion`, {
      method: 'POST',
    });
  },

  deleteAccountTransfer(id: string) {
    return httpClient.request<void>(`/account-transfers/${id}`, { method: 'DELETE' });
  },
};
