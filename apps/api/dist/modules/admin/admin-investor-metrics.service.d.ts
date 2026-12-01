import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import type { AdminInvestorMetricsResponse } from '@budget/shared-types';
interface Params {
    months: number;
    weeks: number;
    activationDays: number;
}
export declare class AdminInvestorMetricsService {
    private readonly prisma;
    private readonly cacheService;
    constructor(prisma: PrismaService, cacheService: CacheService);
    getInvestorMetrics(params: Params): Promise<AdminInvestorMetricsResponse>;
    private buildMonetization;
}
export {};
