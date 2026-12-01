import { PrismaService } from '../../database/prisma.service';
import { GamificationService } from '../gamification/gamification.service';
import { CacheService } from '../../common/cache/cache.service';
import { computeBudgetPeriod } from './budget-period.util';
export { computeBudgetPeriod };
export declare class BudgetsService {
    private readonly prisma;
    private readonly gamificationService;
    private readonly cacheService;
    private readonly logger;
    constructor(prisma: PrismaService, gamificationService: GamificationService, cacheService: CacheService);
    private invalidateChatCache;
    private resolveCategoryId;
    private resolveCategoryAllocations;
    private findByClientId;
    create(accountId: string, userId: string, dto: any, opts?: {
        createdByOAuthClientId?: string;
    }): Promise<({
        categoryAllocations: ({
            category: {
                type: string;
                id: string;
                name: string;
                createdAt: Date;
                updatedAt: Date;
                userId: string | null;
                isDeleted: boolean;
                accountId: string | null;
                icon: string | null;
                clientId: string | null;
                syncVersion: number;
                encryptedPayload: string | null;
                encryptionKeyVersion: number | null;
                color: string | null;
                coicopDivision: string | null;
                coicopSource: string | null;
                systemKey: string | null;
                nameCustomized: boolean;
                isSystem: boolean;
                parentId: string | null;
                embedding: import("@prisma/client/runtime/library").JsonValue | null;
            };
        } & {
            id: string;
            createdAt: Date;
            updatedAt: Date;
            amount: import("@prisma/client/runtime/library").Decimal;
            categoryId: string;
            isDeleted: boolean;
            syncVersion: number;
            budgetId: string;
        })[];
    } & {
        id: string;
        name: string;
        currencyCode: string;
        createdAt: Date;
        updatedAt: Date;
        amount: import("@prisma/client/runtime/library").Decimal;
        startDate: Date;
        endDate: Date | null;
        isActive: boolean;
        period: string;
        userId: string;
        isDeleted: boolean;
        accountId: string;
        clientId: string;
        syncVersion: number;
        encryptedPayload: string | null;
        encryptionKeyVersion: number | null;
        createdByOAuthClientId: string | null;
        alertThreshold: number;
    }) | null>;
    createWithStatus(accountId: string, userId: string, dto: any, opts?: {
        createdByOAuthClientId?: string;
    }): Promise<{
        budget: ({
            categoryAllocations: ({
                category: {
                    type: string;
                    id: string;
                    name: string;
                    createdAt: Date;
                    updatedAt: Date;
                    userId: string | null;
                    isDeleted: boolean;
                    accountId: string | null;
                    icon: string | null;
                    clientId: string | null;
                    syncVersion: number;
                    encryptedPayload: string | null;
                    encryptionKeyVersion: number | null;
                    color: string | null;
                    coicopDivision: string | null;
                    coicopSource: string | null;
                    systemKey: string | null;
                    nameCustomized: boolean;
                    isSystem: boolean;
                    parentId: string | null;
                    embedding: import("@prisma/client/runtime/library").JsonValue | null;
                };
            } & {
                id: string;
                createdAt: Date;
                updatedAt: Date;
                amount: import("@prisma/client/runtime/library").Decimal;
                categoryId: string;
                isDeleted: boolean;
                syncVersion: number;
                budgetId: string;
            })[];
        } & {
            id: string;
            name: string;
            currencyCode: string;
            createdAt: Date;
            updatedAt: Date;
            amount: import("@prisma/client/runtime/library").Decimal;
            startDate: Date;
            endDate: Date | null;
            isActive: boolean;
            period: string;
            userId: string;
            isDeleted: boolean;
            accountId: string;
            clientId: string;
            syncVersion: number;
            encryptedPayload: string | null;
            encryptionKeyVersion: number | null;
            createdByOAuthClientId: string | null;
            alertThreshold: number;
        }) | null;
        isNew: boolean;
    }>;
    findAll(accountId: string, filters?: any): Promise<({
        categoryAllocations: ({
            category: {
                type: string;
                id: string;
                name: string;
                createdAt: Date;
                updatedAt: Date;
                userId: string | null;
                isDeleted: boolean;
                accountId: string | null;
                icon: string | null;
                clientId: string | null;
                syncVersion: number;
                encryptedPayload: string | null;
                encryptionKeyVersion: number | null;
                color: string | null;
                coicopDivision: string | null;
                coicopSource: string | null;
                systemKey: string | null;
                nameCustomized: boolean;
                isSystem: boolean;
                parentId: string | null;
                embedding: import("@prisma/client/runtime/library").JsonValue | null;
            };
        } & {
            id: string;
            createdAt: Date;
            updatedAt: Date;
            amount: import("@prisma/client/runtime/library").Decimal;
            categoryId: string;
            isDeleted: boolean;
            syncVersion: number;
            budgetId: string;
        })[];
    } & {
        id: string;
        name: string;
        currencyCode: string;
        createdAt: Date;
        updatedAt: Date;
        amount: import("@prisma/client/runtime/library").Decimal;
        startDate: Date;
        endDate: Date | null;
        isActive: boolean;
        period: string;
        userId: string;
        isDeleted: boolean;
        accountId: string;
        clientId: string;
        syncVersion: number;
        encryptedPayload: string | null;
        encryptionKeyVersion: number | null;
        createdByOAuthClientId: string | null;
        alertThreshold: number;
    })[]>;
    findOne(accountId: string, id: string): Promise<{
        categoryAllocations: ({
            category: {
                type: string;
                id: string;
                name: string;
                createdAt: Date;
                updatedAt: Date;
                userId: string | null;
                isDeleted: boolean;
                accountId: string | null;
                icon: string | null;
                clientId: string | null;
                syncVersion: number;
                encryptedPayload: string | null;
                encryptionKeyVersion: number | null;
                color: string | null;
                coicopDivision: string | null;
                coicopSource: string | null;
                systemKey: string | null;
                nameCustomized: boolean;
                isSystem: boolean;
                parentId: string | null;
                embedding: import("@prisma/client/runtime/library").JsonValue | null;
            };
        } & {
            id: string;
            createdAt: Date;
            updatedAt: Date;
            amount: import("@prisma/client/runtime/library").Decimal;
            categoryId: string;
            isDeleted: boolean;
            syncVersion: number;
            budgetId: string;
        })[];
    } & {
        id: string;
        name: string;
        currencyCode: string;
        createdAt: Date;
        updatedAt: Date;
        amount: import("@prisma/client/runtime/library").Decimal;
        startDate: Date;
        endDate: Date | null;
        isActive: boolean;
        period: string;
        userId: string;
        isDeleted: boolean;
        accountId: string;
        clientId: string;
        syncVersion: number;
        encryptedPayload: string | null;
        encryptionKeyVersion: number | null;
        createdByOAuthClientId: string | null;
        alertThreshold: number;
    }>;
    update(accountId: string, id: string, dto: any): Promise<({
        categoryAllocations: ({
            category: {
                type: string;
                id: string;
                name: string;
                createdAt: Date;
                updatedAt: Date;
                userId: string | null;
                isDeleted: boolean;
                accountId: string | null;
                icon: string | null;
                clientId: string | null;
                syncVersion: number;
                encryptedPayload: string | null;
                encryptionKeyVersion: number | null;
                color: string | null;
                coicopDivision: string | null;
                coicopSource: string | null;
                systemKey: string | null;
                nameCustomized: boolean;
                isSystem: boolean;
                parentId: string | null;
                embedding: import("@prisma/client/runtime/library").JsonValue | null;
            };
        } & {
            id: string;
            createdAt: Date;
            updatedAt: Date;
            amount: import("@prisma/client/runtime/library").Decimal;
            categoryId: string;
            isDeleted: boolean;
            syncVersion: number;
            budgetId: string;
        })[];
    } & {
        id: string;
        name: string;
        currencyCode: string;
        createdAt: Date;
        updatedAt: Date;
        amount: import("@prisma/client/runtime/library").Decimal;
        startDate: Date;
        endDate: Date | null;
        isActive: boolean;
        period: string;
        userId: string;
        isDeleted: boolean;
        accountId: string;
        clientId: string;
        syncVersion: number;
        encryptedPayload: string | null;
        encryptionKeyVersion: number | null;
        createdByOAuthClientId: string | null;
        alertThreshold: number;
    }) | null>;
    remove(accountId: string, id: string): Promise<{
        success: boolean;
    }>;
    getHistory(accountId: string, id: string, periods?: number, anchorDay?: number | null, now?: Date): Promise<{
        periodStart: string;
        periodEnd: string;
        limit: number;
        actual: number;
        isOverBudget: boolean;
    }[]>;
    private loadCategoryTree;
    getAccountAnchorDay(accountId: string): Promise<number | null>;
    getProgress(accountId: string, id: string, anchorDay?: number | null, now?: Date): Promise<{
        budget: {
            categoryAllocations: ({
                category: {
                    type: string;
                    id: string;
                    name: string;
                    createdAt: Date;
                    updatedAt: Date;
                    userId: string | null;
                    isDeleted: boolean;
                    accountId: string | null;
                    icon: string | null;
                    clientId: string | null;
                    syncVersion: number;
                    encryptedPayload: string | null;
                    encryptionKeyVersion: number | null;
                    color: string | null;
                    coicopDivision: string | null;
                    coicopSource: string | null;
                    systemKey: string | null;
                    nameCustomized: boolean;
                    isSystem: boolean;
                    parentId: string | null;
                    embedding: import("@prisma/client/runtime/library").JsonValue | null;
                };
            } & {
                id: string;
                createdAt: Date;
                updatedAt: Date;
                amount: import("@prisma/client/runtime/library").Decimal;
                categoryId: string;
                isDeleted: boolean;
                syncVersion: number;
                budgetId: string;
            })[];
        } & {
            id: string;
            name: string;
            currencyCode: string;
            createdAt: Date;
            updatedAt: Date;
            amount: import("@prisma/client/runtime/library").Decimal;
            startDate: Date;
            endDate: Date | null;
            isActive: boolean;
            period: string;
            userId: string;
            isDeleted: boolean;
            accountId: string;
            clientId: string;
            syncVersion: number;
            encryptedPayload: string | null;
            encryptionKeyVersion: number | null;
            createdByOAuthClientId: string | null;
            alertThreshold: number;
        };
        periodStart: Date;
        periodEnd: Date;
        spent: number;
        remaining: number;
        overBy: number;
        percentageUsed: number;
        isOverBudget: boolean;
        daysRemaining: number;
        projectedTotal: number;
        dailyBurnRate: number;
        estimatedExhaustionDate: string | undefined;
        categoryBreakdown: any[] | undefined;
    }>;
}
