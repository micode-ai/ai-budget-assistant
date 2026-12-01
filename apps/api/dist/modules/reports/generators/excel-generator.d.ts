interface ExcelReportData {
    accountName: string;
    periodStart: string;
    periodEnd: string;
    totalIncome: number;
    totalExpenses: number;
    currencyCode: string;
    categories: Array<{
        name: string;
        amount: number;
        percentage: number;
    }>;
    fxConverted?: boolean;
    fxApproximate?: boolean;
    expenses: Array<{
        date: string;
        description: string;
        category: string;
        tags: string;
        project: string;
        amount: number;
        currency: string;
        notes: string;
        account?: string;
        note?: string;
    }>;
    accountSubtotals?: Array<{
        name: string;
        spent: number;
        income: number;
        net: number;
    }>;
    excludedAccounts?: string[];
    locale?: string;
    incomes: Array<{
        date: string;
        description: string;
        category: string;
        tags: string;
        project: string;
        amount: number;
        currency: string;
        notes: string;
        account?: string;
        note?: string;
    }>;
}
export declare class ExcelGenerator {
    generate(data: ExcelReportData): Promise<Buffer>;
}
export {};
