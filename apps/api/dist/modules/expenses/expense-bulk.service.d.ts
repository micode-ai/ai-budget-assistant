import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { BulkUpdateExpensesDto } from './dto';
import { MerchantRulesService } from '../merchant-rules/merchant-rules.service';
export declare class ExpenseBulkService {
    private readonly prisma;
    private readonly cacheService;
    private readonly merchantRules?;
    private readonly logger;
    constructor(prisma: PrismaService, cacheService: CacheService, merchantRules?: MerchantRulesService | undefined);
    bulkUpdate(accountId: string, dto: BulkUpdateExpensesDto): Promise<{
        updated: number;
    }>;
}
