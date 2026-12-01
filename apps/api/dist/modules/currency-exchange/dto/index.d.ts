export declare class CreateCurrencyExchangeDto {
    localId: string;
    fromCurrency: string;
    toCurrency: string;
    fromAmount: number;
    toAmount: number;
    exchangeRate: number;
    date: string;
    notes?: string;
    encryptedPayload?: string;
    encryptionKeyVersion?: number;
}
export declare class UpdateCurrencyExchangeDto {
    fromCurrency?: string;
    toCurrency?: string;
    fromAmount?: number;
    toAmount?: number;
    exchangeRate?: number;
    date?: string;
    notes?: string;
    encryptedPayload?: string;
    encryptionKeyVersion?: number;
}
export declare class CurrencyExchangeFiltersDto {
    startDate?: string;
    endDate?: string;
    currency?: string;
}
