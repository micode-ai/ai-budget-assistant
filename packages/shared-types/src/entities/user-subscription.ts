import type { BillingCycle } from './primitives';

export interface UserSubscription {
  id: string;
  accountId: string;
  name: string;
  amount: number;
  currencyCode: string;
  billingCycle: BillingCycle;
  nextRenewalDate: string;
  categoryId: string | null;
  notes: string | null;
  detectedFrom: string | null;
  isActive: boolean;
  /** Day it was marked cancelled (YYYY-MM-DD); null while active or for rows cancelled before ABA-996. */
  cancelledAt?: string | null;
  monthlyEquivalent: number;
  daysUntilRenewal: number;
  createdAt: string;
  updatedAt: string;
}
