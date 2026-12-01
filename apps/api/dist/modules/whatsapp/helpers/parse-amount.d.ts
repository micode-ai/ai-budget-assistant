export interface ParsedAmount {
    amount: number;
    currencyCode?: string;
    description?: string;
}
export declare function parseAmount(text: string): ParsedAmount | null;
