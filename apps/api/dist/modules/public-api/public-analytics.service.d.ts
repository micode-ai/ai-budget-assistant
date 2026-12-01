import { CacheService } from '../../common/cache/cache.service';
import { PrismaService } from '../../database/prisma.service';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';
import { type PublicAnalyticsByCategory, type PublicAnalyticsMonthly, type PublicAnalyticsSummary, type PublicAnalyticsType } from './dto/public-analytics.dto';
export interface PublicAnalyticsQuery {
    from: string;
    to: string;
    currency?: string;
}
type Kind = PublicAnalyticsType;
export declare class PublicAnalyticsService {
    private readonly prisma;
    private readonly exchangeRates;
    private readonly cache;
    constructor(prisma: PrismaService, exchangeRates: ExchangeRateService, cache: CacheService);
    summary(accountId: string, userId: string, q: PublicAnalyticsQuery, _tier: number): Promise<PublicAnalyticsSummary>;
    byCategory(accountId: string, userId: string, q: PublicAnalyticsQuery & {
        type: Kind;
    }, tier: number): Promise<PublicAnalyticsByCategory>;
    monthly(accountId: string, userId: string, q: PublicAnalyticsQuery, _tier: number): Promise<PublicAnalyticsMonthly>;
    private run;
    private loadAmounts;
    private grantorCurrency;
    private load;
}
export {};
