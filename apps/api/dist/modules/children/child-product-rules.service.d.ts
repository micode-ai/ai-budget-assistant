import { PrismaService } from '../../database/prisma.service';
export declare class ChildProductRulesService {
    private readonly prisma;
    constructor(prisma: PrismaService);
    learn(accountId: string, productName: string | null | undefined, childId: string): Promise<void>;
    suggest(accountId: string, names: string[]): Promise<Record<string, string>>;
}
