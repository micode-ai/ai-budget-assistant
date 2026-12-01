export interface NetWorthParts {
    cash: number;
    investments: number;
    owedToMe: number;
    debts: number;
    net: number;
}
export declare const r2: (n: number) => number;
export declare function withNet(p: Omit<NetWorthParts, 'net'>): NetWorthParts;
export declare function monthKey(d: Date): string;
export declare function monthEnds(now: Date, count?: number): {
    month: string;
    at: Date;
    current: boolean;
}[];
export interface DebtRow {
    id: string;
    amount: number;
    currencyCode: string;
    date: Date;
}
export interface RepaymentRow {
    debtId: string;
    amount: number;
    date: Date;
}
export declare function debtRemainingAt(debts: DebtRow[], repayments: RepaymentRow[], at: Date): Map<string, number>;
export interface TradeRow {
    type: string;
    quantity: number;
    date: Date;
}
export declare function quantityAt(holding: {
    quantity: number;
    createdAt: Date;
}, trades: TradeRow[], at: Date): number;
export declare function closeOnOrBefore(prices: {
    date: Date;
    close: number;
}[], at: Date): number | null;
export declare function convertViaEur(amount: number, from: string, to: string, eurRates: Record<string, number>): number | null;
