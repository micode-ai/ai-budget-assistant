import { httpClient } from './http-client';
import type {
  ExpenseDocumentMeta,
  InsuranceClaim,
  InsuranceClaimStatus,
  InsuranceSummary,
  PolicyRecord,
  PolicyType,
  UserSubscription,
} from '@budget/shared-types';

interface CreateUserSubscriptionInput {
  name: string;
  amount: number;
  currencyCode: string;
  billingCycle: 'monthly' | 'yearly' | 'quarterly' | 'weekly';
  nextRenewalDate: string;
  categoryId?: string;
  notes?: string;
  detectedFrom?: string;
  policyType?: PolicyType;
  policyNumber?: string;
  policyRenewalDate?: string;
  vehicleId?: string;
}

interface UpdateUserSubscriptionInput {
  name?: string;
  amount?: number;
  currencyCode?: string;
  billingCycle?: 'monthly' | 'yearly' | 'quarterly' | 'weekly';
  nextRenewalDate?: string;
  categoryId?: string | null;
  notes?: string | null;
  isActive?: boolean;
  cancelledAt?: string;
  policyType?: PolicyType;
  policyNumber?: string | null;
  policyRenewalDate?: string | null;
  vehicleId?: string | null;
}

export interface InsuranceClaimInput {
  date: string;
  amount: number;
  status: InsuranceClaimStatus;
  /** Left out when unchanged: an encrypted account refuses a note. */
  note?: string | null;
  incomeId?: string | null;
}

export const userSubscriptionsApi = {
  list() {
    return httpClient.request<UserSubscription[]>('/user-subscriptions');
  },

  getInsuranceSummary() {
    return httpClient.request<InsuranceSummary>('/user-subscriptions/insurance-summary');
  },

  create(dto: CreateUserSubscriptionInput) {
    return httpClient.request<UserSubscription>('/user-subscriptions', {
      method: 'POST',
      body: JSON.stringify(dto),
    });
  },

  update(id: string, dto: UpdateUserSubscriptionInput) {
    return httpClient.request<UserSubscription>(`/user-subscriptions/${id}`, {
      method: 'PATCH',
      body: JSON.stringify(dto),
    });
  },

  remove(id: string) {
    return httpClient.request<void>(`/user-subscriptions/${id}`, { method: 'DELETE' });
  },

  getPolicyRecord(id: string) {
    return httpClient.request<PolicyRecord>(`/user-subscriptions/${id}/record`);
  },

  addPolicyDocument(id: string, doc: { name: string; mimeType: string; dataBase64: string }) {
    return httpClient.request<ExpenseDocumentMeta>(`/user-subscriptions/${id}/documents`, {
      method: 'POST',
      body: JSON.stringify(doc),
    });
  },

  getPolicyDocument(id: string, docId: string) {
    return httpClient.request<ExpenseDocumentMeta & { dataBase64: string }>(
      `/user-subscriptions/${id}/documents/${docId}`,
    );
  },

  deletePolicyDocument(id: string, docId: string) {
    return httpClient.request<{ success: boolean }>(`/user-subscriptions/${id}/documents/${docId}`, {
      method: 'DELETE',
    });
  },

  addInsuranceClaim(id: string, claim: InsuranceClaimInput) {
    return httpClient.request<InsuranceClaim>(`/user-subscriptions/${id}/claims`, {
      method: 'POST',
      body: JSON.stringify(claim),
    });
  },

  updateInsuranceClaim(id: string, claimId: string, claim: InsuranceClaimInput) {
    return httpClient.request<InsuranceClaim>(`/user-subscriptions/${id}/claims/${claimId}`, {
      method: 'PATCH',
      body: JSON.stringify(claim),
    });
  },

  deleteInsuranceClaim(id: string, claimId: string) {
    return httpClient.request<{ success: boolean }>(`/user-subscriptions/${id}/claims/${claimId}`, {
      method: 'DELETE',
    });
  },
};
