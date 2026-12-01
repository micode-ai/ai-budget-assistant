import type { RealSalaryCategoryRow, RealSalaryProfileResponse, RealSalaryResponse, SalaryProfileDto } from '@budget/shared-types';
import { PrismaService } from '../../../database/prisma.service';
import { CacheService } from '../../../common/cache/cache.service';
import { ExchangeRateService } from '../../currency-exchange/exchange-rate.service';
import { PriceHistoryService } from '../../price-history/price-history.service';
import { OfficialInflationService } from './official-inflation.service';
import { CoicopClassifierService } from './coicop-classifier.service';
export declare function realSalaryCacheKey(accountId: string, userId: string, currency: string): string;
export declare class RealSalaryService {
    private readonly prisma;
    private readonly cache;
    private readonly exchangeRateService;
    private readonly priceHistory;
    private readonly official;
    private readonly classifier;
    constructor(prisma: PrismaService, cache: CacheService, exchangeRateService: ExchangeRateService, priceHistory: PriceHistoryService, official: OfficialInflationService, classifier: CoicopClassifierService);
    compute(accountId: string, userId: string, baseCurrency: string): Promise<RealSalaryResponse>;
    getProfile(accountId: string, userId: string): Promise<RealSalaryProfileResponse>;
    saveProfile(accountId: string, userId: string, dto: SalaryProfileDto): Promise<SalaryProfileDto>;
    listCategories(accountId: string, baseCurrency: string): Promise<RealSalaryCategoryRow[]>;
    bustAccount(accountId: string): Promise<void>;
    private loadIncomes;
    private loadSpend;
    private loadSpendParts;
}
