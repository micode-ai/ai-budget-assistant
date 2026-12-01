export declare class CreateAccountTransferDto {
    localId: string;
    fromAccountId: string;
    fromCurrency: string;
    fromAmount: number;
    toAccountId: string;
    toCurrency: string;
    toAmount: number;
    exchangeRate: number;
    date: string;
    notes?: string;
    countAsIncome?: boolean;
}
export declare class UpdateAccountTransferDto {
    fromAccountId?: string;
    toAccountId?: string;
    fromCurrency?: string;
    toCurrency?: string;
    fromAmount?: number;
    toAmount?: number;
    exchangeRate?: number;
    date?: string;
    notes?: string;
    countAsIncome?: boolean;
}
