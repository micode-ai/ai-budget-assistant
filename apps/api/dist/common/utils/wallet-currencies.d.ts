export interface WalletCurrencyRow {
    currencyCode: string;
    isDeleted: boolean;
    initialAmount: number;
}
export interface ResolvedWalletCurrency {
    currencyCode: string;
    initialAmount: number;
    derived: boolean;
}
export declare function resolveWalletCurrencies(rows: WalletCurrencyRow[], currenciesWithMovements: Iterable<string>): ResolvedWalletCurrency[];
