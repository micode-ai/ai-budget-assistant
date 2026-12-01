declare const BILLING_CYCLES: readonly ["monthly", "yearly", "quarterly", "weekly"];
type BillingCycle = (typeof BILLING_CYCLES)[number];
export declare class CreateUserSubscriptionDto {
    name: string;
    amount: number;
    currencyCode: string;
    billingCycle: BillingCycle;
    nextRenewalDate: string;
    categoryId?: string;
    notes?: string;
    detectedFrom?: string;
}
export declare class UpdateUserSubscriptionDto {
    name?: string;
    amount?: number;
    currencyCode?: string;
    billingCycle?: BillingCycle;
    nextRenewalDate?: string;
    categoryId?: string | null;
    notes?: string | null;
    isActive?: boolean;
}
export {};
