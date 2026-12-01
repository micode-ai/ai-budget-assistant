import type { EngagementBlock, RetentionBlock, ActivationBlock, GrowthBlock } from '@budget/shared-types';
export declare const MRR_MONTHLY_USD: {
    readonly pro: {
        readonly monthly: 4.99;
        readonly yearly: number;
    };
    readonly business: {
        readonly monthly: 19.99;
        readonly yearly: number;
    };
};
export interface SignupRow {
    userId: string;
    createdAt: Date;
}
export interface ActivityEvent {
    userId: string;
    createdAt: Date;
}
export interface PaidSubRow {
    tier: 'pro' | 'business';
    currentPeriodStart: Date | null;
    currentPeriodEnd: Date | null;
    currencyCode: string;
}
export declare function utcDay(d: Date): string;
export declare function utcMonday(d: Date): Date;
export declare function subInterval(start: Date | null, end: Date | null): 'monthly' | 'yearly';
export declare function buildActiveDays(events: ActivityEvent[]): Map<string, Set<string>>;
export declare function computeEngagement(active: Map<string, Set<string>>, now: Date): EngagementBlock;
export declare function computeWeeklyRetention(signups: SignupRow[], active: Map<string, Set<string>>, weeks: number, now: Date): RetentionBlock;
export declare function computeActivation(signups: SignupRow[], active: Map<string, Set<string>>, windowDays: number, now: Date): ActivationBlock;
export declare function computeGrowth(signups: SignupRow[], months: number, now: Date): GrowthBlock;
export interface RawSubRow {
    tier: string;
    status: string;
    stripeSubscriptionId: string | null;
    currentPeriodStart: Date | null;
    currentPeriodEnd: Date | null;
    user?: {
        currencyCode?: string | null;
    } | null;
}
export declare function toMrrRows(subs: RawSubRow[], predicate: (s: RawSubRow) => boolean): PaidSubRow[];
export declare function normalizeMrr(subs: PaidSubRow[]): {
    mrrUsd: number;
    approximate: boolean;
    payingUsers: number;
};
export declare function computeTrialConversion(endedTrialPaidFlags: boolean[]): number | null;
export declare function computeChurn(params: {
    payingNow: number;
    churnedCount: number;
    mrrNow: number;
    churnedMrr?: number | null;
}): {
    logoChurnMonthly: number | null;
    revenueChurnMonthly: number | null;
};
