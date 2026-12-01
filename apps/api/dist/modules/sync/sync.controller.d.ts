import { SyncService, SyncResult } from './sync.service';
import { AuthenticatedRequest } from '../../common/types';
import type { SyncChange } from '@budget/shared-types';
export declare class SyncController {
    private readonly syncService;
    constructor(syncService: SyncService);
    pushChanges(req: AuthenticatedRequest, body: {
        changes: SyncChange[];
    }): Promise<{
        results: SyncResult[];
        serverTimestamp: string;
        summary: {
            success: number;
            conflicts: number;
            errors: number;
        };
    }>;
    pullChanges(req: AuthenticatedRequest, since: string): Promise<{
        changes: ({
            entityType: "expense";
            entityId: string;
            operation: "update" | "delete";
            data: import("./sync-types").ExpenseRecord;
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
            data: import("./sync-types").BudgetRecord;
            version: number;
            timestamp: string;
        } | {
            entityType: "category";
            entityId: string;
            operation: "update" | "delete";
            data: import("./sync-types").CategoryRecord;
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
