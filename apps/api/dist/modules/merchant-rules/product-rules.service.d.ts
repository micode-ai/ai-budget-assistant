import { PrismaService } from '../../database/prisma.service';
export declare function normalizeProductName(name: string): string;
export declare class ProductRulesService {
    private readonly prisma;
    private readonly logger;
    constructor(prisma: PrismaService);
    getRulesMap(accountId: string): Promise<Map<string, string>>;
    upsertRules(accountId: string, rules: Array<{
        ruleKey: string;
        categoryId: string;
    }>): Promise<void>;
    forgetRules(accountId: string, rules: Array<{
        ruleKey: string;
        categoryId: string;
    }>): Promise<void>;
}
