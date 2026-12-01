export declare const FONT_REGULAR: string;
export declare const FONT_BOLD: string;
interface PdfReportData {
    accountName: string;
    periodStart: string;
    periodEnd: string;
    totalIncome: number;
    totalExpenses: number;
    currencyCode: string;
    locale?: string;
    categories: Array<{
        name: string;
        amount: number;
        percentage: number;
    }>;
    transactions: Array<{
        date: string;
        type: 'expense' | 'income';
        description: string;
        category: string;
        amount: number;
        currency: string;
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
    fxConverted?: boolean;
    fxApproximate?: boolean;
}
export declare class PdfGenerator {
    generate(data: PdfReportData): Promise<Buffer>;
}
export {};
