import { PrismaService } from '../../database/prisma.service';
import { ExpensesService } from '../expenses/expenses.service';
import { IncomesService } from '../incomes/incomes.service';
import { CommunityPriceService } from '../community-prices/community-price.service';
import { AnomalyService } from '../anomaly/anomaly.service';
import type { SyncChange } from '@budget/shared-types';
import { SyncResult, ExpenseRecord, BudgetRecord, CategoryRecord } from './sync-types';
export type { SyncResult, ExpenseRecord, BudgetRecord, CategoryRecord } from './sync-types';
export declare class SyncService {
    private readonly prisma;
    private readonly expensesService;
    private readonly incomesService;
    private readonly communityPrices?;
    private readonly anomalyService?;
    private readonly logger;
    constructor(prisma: PrismaService, expensesService: ExpensesService, incomesService: IncomesService, communityPrices?: CommunityPriceService | undefined, anomalyService?: AnomalyService | undefined);
    private get handlerContext();
    pushChanges(accountId: string, userId: string, changes: SyncChange[]): Promise<SyncResult[]>;
    private processChange;
    private processRelationChange;
    private ownsAll;
    pullChanges(accountId: string, userId: string, since: Date): Promise<{
        changes: ({
            entityType: "expense";
            entityId: string;
            operation: "update" | "delete";
            data: ExpenseRecord;
            version: number;
            timestamp: string;
        } | {
            entityType: "expense_item";
            entityId: string;
            operation: "update" | "delete";
            data: {
                id: string;
                isDeleted: boolean;
                syncVersion: number;
                updatedAt: Date;
            };
            version: number;
            timestamp: string;
        } | {
            entityType: "budget";
            entityId: string;
            operation: "update" | "delete";
            data: BudgetRecord;
            version: number;
            timestamp: string;
        } | {
            entityType: "category";
            entityId: string;
            operation: "update" | "delete";
            data: CategoryRecord;
            version: number;
            timestamp: string;
        } | {
            entityType: "income";
            entityId: string;
            operation: "update" | "delete";
            data: {
                clientId: string;
                isDeleted: boolean;
                syncVersion: number;
                updatedAt: Date;
            };
            version: number;
            timestamp: string;
        } | {
            entityType: "tag";
            entityId: string;
            operation: "update" | "delete";
            data: {
                id: string;
                isDeleted: boolean;
                syncVersion: number;
                updatedAt: Date;
            };
            version: number;
            timestamp: string;
        } | {
            entityType: "project";
            entityId: string;
            operation: "update" | "delete";
            data: {
                clientId: string;
                isDeleted: boolean;
                syncVersion: number;
                updatedAt: Date;
            };
            version: number;
            timestamp: string;
        } | {
            entityType: "expense_tag";
            entityId: string;
            operation: "update" | "delete";
            data: {
                id: string;
                isDeleted: boolean;
                updatedAt: Date;
            };
            version: number;
            timestamp: string;
        } | {
            entityType: "project_expense";
            entityId: string;
            operation: "update" | "delete";
            data: {
                id: string;
                isDeleted: boolean;
                updatedAt: Date;
            };
            version: number;
            timestamp: string;
        } | {
            entityType: "expense_category_split";
            entityId: string;
            operation: "update" | "delete";
            data: {
                id: string;
                isDeleted: boolean;
                updatedAt: Date;
            };
            version: number;
            timestamp: string;
        } | {
            entityType: "portfolio_holding";
            entityId: string;
            operation: "update" | "delete";
            data: {
                clientId: string;
                isDeleted: boolean;
                syncVersion: number;
                updatedAt: Date;
            };
            version: number;
            timestamp: string;
        } | {
            entityType: "investment_transaction";
            entityId: string;
            operation: "update" | "delete";
            data: {
                clientId: string;
                isDeleted: boolean;
                syncVersion: number;
                updatedAt: Date;
            };
            version: number;
            timestamp: string;
        } | {
            entityType: "shopping_list";
            entityId: string;
            operation: "update" | "delete";
            data: {
                clientId: string;
                isDeleted: boolean;
                syncVersion: number;
                updatedAt: Date;
            };
            version: number;
            timestamp: string;
        } | {
            entityType: "shopping_list_item";
            entityId: string;
            operation: "update" | "delete";
            data: {
                shoppingListId: string;
                clientId: string;
                isDeleted: boolean;
                syncVersion: number;
                updatedAt: Date;
                shoppingList: {
                    clientId: string;
                };
            };
            version: number;
            timestamp: string;
        } | {
            entityType: "child";
            entityId: string;
            operation: "update" | "delete";
            data: {
                id: string;
                clientId: string | null;
                isDeleted: boolean;
                syncVersion: number;
                updatedAt: Date;
            };
            version: number;
            timestamp: string;
        } | {
            entityType: "expense_child";
            entityId: string;
            operation: "update" | "delete";
            data: {
                share: number;
                id: string;
                isDeleted: boolean;
                syncVersion: number;
                updatedAt: Date;
            };
            version: number;
            timestamp: string;
        })[];
        serverTimestamp: string;
    }>;
}
