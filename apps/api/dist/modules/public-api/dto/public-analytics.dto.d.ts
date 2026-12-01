export declare const ANALYTICS_TYPES: readonly ["expense", "income"];
export type PublicAnalyticsType = (typeof ANALYTICS_TYPES)[number];
export declare const ANALYTICS_MAX_DAYS = 366;
export declare const ANALYTICS_MAX_MONTHS = 24;
export declare class PublicAnalyticsQueryDto {
    from: string;
    to: string;
    currency?: string;
}
export declare class PublicAnalyticsByCategoryQueryDto extends PublicAnalyticsQueryDto {
    type?: PublicAnalyticsType;
}
declare abstract class PublicAnalyticsEnvelope {
    currency: string;
    from: string;
    to: string;
    fx_converted: boolean;
    fx_approximate: boolean;
    encrypted_fields: string[];
}
export declare class PublicAnalyticsSummary extends PublicAnalyticsEnvelope {
    total_income: string;
    total_expenses: string;
    net: string;
    transaction_count: number;
}
export declare class PublicAnalyticsCategoryAmount {
    category_id: string | null;
    category_name: string | null;
    amount: string;
    share: number;
}
export declare class PublicAnalyticsByCategory extends PublicAnalyticsEnvelope {
    data: PublicAnalyticsCategoryAmount[];
}
export declare class PublicAnalyticsMonth {
    month: string;
    income: string;
    expenses: string;
    net: string;
}
export declare class PublicAnalyticsMonthly extends PublicAnalyticsEnvelope {
    data: PublicAnalyticsMonth[];
}
export {};
