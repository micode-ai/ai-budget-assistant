export interface UpcomingSubscriptionRow {
    name: string;
    amount: unknown;
    currencyCode: string;
    billingCycle: string;
    nextRenewalDate: Date;
}
export interface UpcomingRecurringRow {
    recurringId: string | null;
    recurringPeriod: string | null;
    date: Date;
    amount: unknown;
    currencyCode: string;
    description: string | null;
}
export declare function loadUpcomingObligations(prisma: any, accountId: string, parts?: {
    subscriptions?: boolean;
    recurring?: boolean;
}): Promise<{
    subscriptions: UpcomingSubscriptionRow[];
    recurring: UpcomingRecurringRow[];
}>;
