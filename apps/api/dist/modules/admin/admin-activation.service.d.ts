import type { AdminActivationReportResponse } from '@budget/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
export declare class AdminActivationService {
    private readonly prisma;
    private readonly cache;
    constructor(prisma: PrismaService, cache: CacheService);
    getReport(params: {
        weeks: number;
        includeInternal: boolean;
    }): Promise<AdminActivationReportResponse>;
}
