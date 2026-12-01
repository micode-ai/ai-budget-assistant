export declare class GenerateReportDto {
    format: 'csv' | 'pdf' | 'excel';
    startDate: string;
    endDate: string;
    categoryIds?: string[];
    tagIds?: string[];
    projectIds?: string[];
    currencyCode?: string;
    includeIncomes?: boolean;
    includeExpenses?: boolean;
    locale?: string;
}
export declare class UpdateReportPreferencesDto {
    weeklyEmailEnabled?: boolean;
    weeklyEmailDay?: number;
    monthlyDigestEnabled?: boolean;
}
