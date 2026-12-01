import { PrismaService } from '../../database/prisma.service';
export declare class DigestService {
    private readonly prisma;
    private readonly logger;
    constructor(prisma: PrismaService);
    getDigest(accountId: string, month: string): Promise<{
        digest: import("@prisma/client/runtime/library").JsonValue;
        generatedAt: string;
    } | {
        digest: {
            periodLabel: string;
            currencyCode: string;
            totalIncome: number;
            totalExpenses: number;
            savingsRate: number;
            topCategories: {
                categoryId: string | null;
                name: string;
                amount: number;
                percentage: number;
            }[];
            incomeChange: number;
            expenseChange: number;
        };
        generatedAt: string;
    }>;
}
