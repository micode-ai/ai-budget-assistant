export declare class CreatePortfolioHoldingDto {
    localId: string;
    assetSymbol: string;
    assetName: string;
    assetType: 'stock' | 'crypto' | 'etf' | 'bond' | 'commodity';
    assetExchange?: string;
    assetCurrency?: string;
    notes?: string;
}
export declare class CreateInvestmentTransactionDto {
    localId: string;
    holdingId: string;
    type: 'buy' | 'sell';
    quantity: number;
    pricePerUnit: number;
    fee?: number;
    date: string;
    notes?: string;
}
export declare class UpdateInvestmentTransactionDto {
    quantity?: number;
    pricePerUnit?: number;
    fee?: number;
    date?: string;
    notes?: string;
}
export declare class PortfolioAnalyticsRequestDto {
    period: 'week' | 'month' | 'quarter' | 'year' | 'all';
    benchmark?: string;
}
