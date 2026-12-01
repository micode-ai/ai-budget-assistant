interface TransactionRow {
    date: string;
    type: 'expense' | 'income';
    description: string;
    category: string;
    tags: string;
    project: string;
    amount: number;
    currency: string;
    account?: string;
    note?: string;
}
export interface CsvConsolidatedExtras {
    accountSubtotals?: Array<{
        name: string;
        spent: number;
        income: number;
        net: number;
    }>;
    totals?: {
        spent: number;
        income: number;
        net: number;
    };
    excludedAccounts?: string[];
    locale?: string;
}
export declare class CsvGenerator {
    generate(rows: TransactionRow[], extras?: CsvConsolidatedExtras): Buffer;
    private escapeCsv;
}
export {};
