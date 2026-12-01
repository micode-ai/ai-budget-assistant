export interface ShareInput {
    expenseId: string;
    paidByUserId: string;
    amountInAccountCurrency: number;
    shares: {
        userId: string;
        shareAmount: number;
    }[];
}
export interface Balance {
    userId: string;
    netAmount: number;
}
export interface SuggestedTransfer {
    fromUserId: string;
    toUserId: string;
    amount: number;
}
export declare function round2(n: number): number;
export declare function computeBalances(expenses: ShareInput[]): Balance[];
export declare function simplifyDebts(balances: Balance[]): SuggestedTransfer[];
