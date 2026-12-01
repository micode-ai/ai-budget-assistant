export interface CompedSubRow {
    tier: string;
    status: string;
    stripeSubscriptionId?: string | null;
}
type PaidTier = 'pro' | 'business';
export declare function isComplimentarySub(sub: CompedSubRow | null | undefined): boolean;
export declare function isStripePaidSub(sub: CompedSubRow | null | undefined): boolean;
export declare const PAID_SUB_WHERE: {
    tier: {
        in: PaidTier[];
    };
    status: "active";
    stripeSubscriptionId: {
        not: null;
    };
};
export declare const COMPED_SUB_WHERE: {
    tier: {
        in: PaidTier[];
    };
    status: "active";
    stripeSubscriptionId: null;
};
export {};
