export declare function parseGermanDate(raw: string | undefined): string;
export declare function parseGermanAmount(raw: string | undefined): number;
export declare function findHeaderLine(lines: string[], needles: string[]): number;
export declare function parseTable(text: string, needles: string[], delimiter?: string): {
    rows: Record<string, string>[];
    headers: string[];
};
export declare function detectCells(headers: string[], sampleRows?: string[][]): string[];
export declare function clean(s: string | undefined): string;
export declare function germanRow(idx: number, f: {
    date: string;
    amount: number;
    currency?: string;
    counterparty?: string;
    purpose?: string;
}): {
    idx: number;
    kind: "expense" | "income";
    date: string;
    amount: number;
    currencyCode: string;
    description: string;
    merchant: string | undefined;
    suggestedCategoryName: string | undefined;
} | null;
export type GermanRow = NonNullable<ReturnType<typeof germanRow>>;
export declare const notNull: <T>(r: T | null) => r is T;
