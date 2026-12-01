import { ConfigService } from '@nestjs/config';
export interface PricePoint {
    date: string;
    open: number;
    high: number;
    low: number;
    close: number;
    volume: number;
}
export interface AssetSearchResult {
    symbol: string;
    name: string;
    type: 'stock' | 'crypto' | 'etf' | 'bond' | 'commodity';
    exchange: string;
    currency: string;
    isRecommended?: boolean;
}
export declare class TwelveDataService {
    private readonly configService;
    private readonly logger;
    private readonly apiKey;
    private readonly baseUrl;
    constructor(configService: ConfigService);
    searchAssets(query: string): Promise<AssetSearchResult[]>;
    getCurrentPrice(symbol: string, exchange?: string): Promise<number | null>;
    getBatchPrices(symbols: string[]): Promise<Map<string, number>>;
    getTimeSeries(symbol: string, days: number): Promise<PricePoint[]>;
    private toYahooSymbol;
    private getYahooPrice;
    private getYahooTimeSeries;
    private fetchApi;
    private mapInstrumentType;
    private sortAndMarkRecommended;
    private getFromCache;
    private setCache;
    private checkRateLimit;
    private incrementDailyCounter;
}
