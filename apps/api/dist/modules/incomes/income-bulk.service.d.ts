import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { BulkUpdateIncomesDto } from './dto';
export declare class IncomeBulkService {
    private readonly prisma;
    private readonly cacheService;
    constructor(prisma: PrismaService, cacheService: CacheService);
    bulkUpdate(accountId: string, dto: BulkUpdateIncomesDto): Promise<{
        updated: number;
    }>;
}
