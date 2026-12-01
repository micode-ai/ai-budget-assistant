import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { AnomalyService } from '../anomaly/anomaly.service';
import { MergeExpensesDto, MoveExpenseDto } from './dto';
import { ProductRulesService } from '../merchant-rules/product-rules.service';
export declare class ExpenseCrossAccountService {
    private readonly prisma;
    private readonly anomalyService;
    private readonly cacheService;
    private readonly productRules?;
    private readonly logger;
    constructor(prisma: PrismaService, anomalyService: AnomalyService, cacheService: CacheService, productRules?: ProductRulesService | undefined);
    mergeExpenses(accountId: string, _userId: string, dto: MergeExpensesDto): Promise<{
        keptId: string;
        mergedId: string;
    }>;
    moveToAccount(sourceAccountId: string, userId: string, id: string, dto: MoveExpenseDto): Promise<{
        id: string;
        accountId: string;
        categoryId: string | null;
    }>;
    private remapCategory;
    private forgetSourceRules;
}
