import type { BillingCycle } from './primitives';

export type PolicyType = 'home' | 'health' | 'life' | 'travel' | 'pet' | 'car' | 'other';

export interface InsuranceSummary {
  currencyCode: string;
  yearlyTotal: number;
  policyCount: number;
  /** Policies left out of the total because their currency has no known rate. */
  excludedCount: number;
  incomeLast12Months: number;
  /** Yearly total as a percentage of the income, or null when it cannot be computed honestly. */
  incomeShare: number | null;
  fxApproximate: boolean;
}

export interface UserSubscription {
  id: string;
  accountId: string;
  name: string;
  amount: number;
  currencyCode: string;
  billingCycle: BillingCycle;
  nextRenewalDate: string;
  /** The day of month it is charged on, when a short month has moved the date off it. */
  renewalDay?: number | null;
  categoryId: string | null;
  notes: string | null;
  detectedFrom: string | null;
  isActive: boolean;
  /** Day it was marked cancelled (YYYY-MM-DD); null while active or for rows cancelled before ABA-996. */
  cancelledAt?: string | null;
  /** Non-null = this row is an insurance policy. */
  policyType?: PolicyType | null;
  policyNumber?: string | null;
  /** Contract renewal date as entered (YYYY-MM-DD), when it differs from the next payment. */
  policyRenewalDate?: string | null;
  /** Computed: the next contract renewal of a policy (YYYY-MM-DD), or null when unknown. */
  renewalDate?: string | null;
  /** The vehicle a car policy insures. */
  vehicleId?: string | null;
  monthlyEquivalent: number;
  daysUntilRenewal: number;
  createdAt: string;
  updatedAt: string;
}

export type InsuranceClaimStatus = 'sent' | 'paid' | 'rejected';

export interface InsuranceClaim {
  id: string;
  date: string;
  amount: number;
  currencyCode: string;
  status: InsuranceClaimStatus;
  note: string | null;
  /** The income that received the payout; only on a paid claim. */
  income: { id: string; amount: number; currencyCode: string; date: string; description: string | null } | null;
}

/** Files and claims kept on one insurance policy. */
export interface PolicyRecord {
  documents: import('./expense').ExpenseDocumentMeta[];
  claims: InsuranceClaim[];
  totals: {
    currencyCode: string;
    /** Null when the account's amounts are end-to-end encrypted. */
    premiumsPaid: number | null;
    claimsReceived: number;
    claimsPending: number;
    fxApproximate: boolean;
  };
  /** Encrypted account: no new files and no claim notes. */
  encrypted: boolean;
}
