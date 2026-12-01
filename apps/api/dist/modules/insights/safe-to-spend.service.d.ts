import { PrismaService } from '../../database/prisma.service';
import { WalletService } from '../wallet/wallet.service';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';
import { CacheService } from '../../common/cache/cache.service';
import type { SafeToSpendResponse, AffordabilityVerdict } from '@budget/shared-types';
export declare function safeToSpendCacheKey(accountId: string, baseCurrency: string): string;
export declare class SafeToSpendService {
    private readonly prisma;
    private readonly walletService;
    private readonly exchangeRateService;
    private readonly cacheService;
    private readonly logger;
    constructor(prisma: PrismaService, walletService: WalletService, exchangeRateService: ExchangeRateService, cacheService: CacheService);
    private endOfMonth;
    private daysUntil;
    private inferMonthlyIncome;
    private sumUpcomingSubscriptions;
    private sumUpcomingRecurring;
    private sumGoalContributions;
    compute(accountId: string, _userId: string, baseCurrency: string): Promise<SafeToSpendResponse>;
    private computeUncached;
    checkAffordability(accountId: string, userId: string, baseCurrency: string, amount: number, currencyCode: string): Promise<AffordabilityVerdict>;
    private getGoalDetailsForAffordability;
}
