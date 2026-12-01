export interface CurrencyRow {
    amount: unknown;
    currencyCode: string;
}
export interface ConvertedRows<T> {
    rows: Array<{
        row: T;
        baseAmount: number;
    }>;
    total: number;
    fxConverted: boolean;
    fxApproximate: boolean;
}
export declare function needsConversion(rows: CurrencyRow[], baseCurrency: string): boolean;
export declare function convertRowsToBase<T extends CurrencyRow>(rows: T[], baseCurrency: string, rates: Record<string, number> | null): ConvertedRows<T>;
export declare function buildCategoryTotals<T extends CurrencyRow>(converted: Array<{
    row: T;
    baseAmount: number;
}>, categoryNameOf: (row: T) => string, total: number, uncategorizedLabel?: string): Array<{
    name: string;
    amount: number;
    percentage: number;
}>;
