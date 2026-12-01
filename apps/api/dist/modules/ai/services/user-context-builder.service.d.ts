import { PrismaService } from '../../../database/prisma.service';
import { CacheService } from '../../../common/cache/cache.service';
import { CategoriesService } from '../../categories/categories.service';
import { DebtsService } from '../../debts/debts.service';
export declare const ucKey: (accountId: string) => string;
export interface UserContext {
    totalSpentThisMonth: number;
    monthlyBudget: number;
    topCategories: {
        name: string;
        amount: number;
    }[];
    recentExpenses: {
        description: string;
        amount: number;
        category?: string;
        items?: {
            description: string;
            totalPrice: number;
        }[];
    }[];
    tags: {
        name: string;
    }[];
    projects: {
        name: string;
        spent: number;
    }[];
    topItems: {
        description: string;
        totalSpent: number;
        count: number;
    }[];
    savingsGoals: {
        id: string;
        name: string;
        targetAmount: number;
        currentAmount: number;
        currencyCode: string;
        deadline: string;
        status: string;
    }[];
    categoryNames: string[];
    activeDebts: {
        id: string;
        type: 'lent' | 'borrowed';
        contactName: string;
        remainingAmount: number;
        currencyCode: string;
        status: string;
    }[];
    hasAnyTransactions?: boolean;
    monthStart?: string;
    previousMonthStart?: string;
    previousMonthEnd?: string;
}
export declare class UserContextBuilder {
    private readonly prisma;
    private readonly cache;
    private readonly categoriesService;
    private readonly debtsService;
    constructor(prisma: PrismaService, cache: CacheService, categoriesService: CategoriesService, debtsService: DebtsService);
    build(userId: string, accountId?: string): Promise<UserContext>;
}
