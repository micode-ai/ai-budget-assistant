export declare class ConsolidatedReportBody {
    format: 'csv' | 'pdf' | 'excel';
    startDate: string;
    endDate: string;
    includeIncomes?: boolean;
    includeExpenses?: boolean;
    locale?: string;
    exclude?: string[];
    groupId?: string;
}
