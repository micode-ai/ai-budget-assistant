export interface WalletBalanceTotals {
    totalIncomes: number;
    totalExpenses: number;
    totalExchangedIn: number;
    totalExchangedOut: number;
    totalTransferredIn: number;
    totalTransferredOut: number;
    totalAdjustments?: number;
}
export interface WalletBalanceRow extends WalletBalanceTotals {
    currencyCode: string;
    initialAmount: number;
    currentBalance: number;
}
export declare const EMPTY_WALLET_TOTALS: WalletBalanceTotals;
export declare function buildWalletBalanceRow(currencyCode: string, initialAmount: number, totals: WalletBalanceTotals): WalletBalanceRow;
export declare function accountCurrencyKey(accountId: string, currencyCode: string): string;
