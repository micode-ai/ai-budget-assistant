import type { MerchantRuleReapplyPreview } from '@budget/shared-types';
import { PrismaService } from '../../database/prisma.service';
import { CacheService } from '../../common/cache/cache.service';
import { MerchantCategoryRuleResponse } from './dto';
export declare class MerchantRulesService {
    private readonly prisma;
    private readonly cacheService;
    constructor(prisma: PrismaService, cacheService: CacheService);
    upsertRule(accountId: string, merchantNormalized: string, categoryId: string): Promise<void>;
    getRulesMap(accountId: string): Promise<Map<string, string>>;
    listRules(accountId: string): Promise<MerchantCategoryRuleResponse[]>;
    deleteRule(accountId: string, id: string): Promise<void>;
    private getOwnedRule;
    previewReapply(accountId: string, ruleId: string): Promise<MerchantRuleReapplyPreview>;
    reapply(accountId: string, ruleId: string, categoryIds: string[]): Promise<{
        updated: number;
    }>;
}
