import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { WalletService } from '../wallet/wallet.service';
import { ExchangeRateService } from '../currency-exchange/exchange-rate.service';
import { HistoricalRateService } from '../currency-exchange/historical-rate.service';
import type { NetWorthResponse } from '@budget/shared-types';
export declare function netWorthCacheKey(userId: string, base: string, excluded: string[]): string;
export declare class NetWorthService {
    private readonly prisma;
    private readonly walletService;
    private readonly exchangeRateService;
    private readonly cache;
    private readonly historicalRates?;
    private readonly logger;
    constructor(prisma: PrismaService, walletService: WalletService, exchangeRateService: ExchangeRateService, cache: CacheService, historicalRates?: HistoricalRateService | undefined);
    getNetWorth(userId: string, baseCurrency: string, excluded?: string[]): Promise<NetWorthResponse>;
    compute(userId: string, base: string, excluded: string[], now: Date): Promise<NetWorthResponse>;
    private movementsSince;
}
