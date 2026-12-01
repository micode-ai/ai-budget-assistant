export declare class CreateExchangeRateWatchDto {
    fromCurrency: string;
    toCurrency: string;
    targetRate: number;
    direction: 'above' | 'below';
}
