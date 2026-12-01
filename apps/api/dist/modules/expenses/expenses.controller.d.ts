import { TransactionRevisionsService } from '../transaction-revisions/transaction-revisions.service';
import { ExpensesService } from './expenses.service';
import { ExpenseBulkService } from './expense-bulk.service';
import { ExpenseCrossAccountService } from './expense-cross-account.service';
import { BudgetAlertService } from '../budgets/budget-alert.service';
import { SharedActivityService } from '../notifications/shared-activity.service';
import { CreateExpenseDto, UpdateExpenseDto, ExpenseFiltersDto, CreateExpenseItemDto, UpdateExpenseItemDto, SaveReceiptImageDto, SaveReceiptPartsDto, BulkUpdateExpensesDto, MergeExpensesDto, MoveExpenseDto } from './dto';
import { AuthenticatedRequest } from '../../common/types';
export declare class ExpensesController {
    private readonly expensesService;
    private readonly expenseBulkService;
    private readonly expenseCrossAccountService;
    private readonly budgetAlertService;
    private readonly sharedActivityService;
    private readonly revisionsService;
    private readonly logger;
    constructor(expensesService: ExpensesService, expenseBulkService: ExpenseBulkService, expenseCrossAccountService: ExpenseCrossAccountService, budgetAlertService: BudgetAlertService, sharedActivityService: SharedActivityService, revisionsService: TransactionRevisionsService);
    create(req: AuthenticatedRequest, dto: CreateExpenseDto): Promise<any>;
    findAll(req: AuthenticatedRequest, filters: ExpenseFiltersDto): Promise<{
        data: any[];
        pagination: {
            page: number;
            limit: number;
            total: number;
            totalPages: number;
            hasNext: boolean;
            hasPrev: boolean;
        };
    }>;
    revisions(req: AuthenticatedRequest, id: string): Promise<{
        id: string;
        userId: string | null;
        userName: string | null;
        createdAt: Date;
        changes: Record<string, {
            from: unknown;
            to: unknown;
        }>;
    }[]>;
    findOne(req: AuthenticatedRequest, id: string): Promise<any>;
    bulkUpdate(req: AuthenticatedRequest, dto: BulkUpdateExpensesDto): Promise<{
        updated: number;
    }>;
    mergeExpenses(req: AuthenticatedRequest, dto: MergeExpensesDto): Promise<{
        keptId: string;
        mergedId: string;
    }>;
    update(req: AuthenticatedRequest, id: string, dto: UpdateExpenseDto): Promise<any>;
    remove(req: AuthenticatedRequest, id: string): Promise<{
        success: boolean;
    }>;
    stopRecurring(req: AuthenticatedRequest, id: string): Promise<{
        id: any;
        isRecurring: boolean;
    }>;
    move(req: AuthenticatedRequest, id: string, dto: MoveExpenseDto): Promise<{
        id: string;
        accountId: string;
        categoryId: string | null;
    }>;
    getItems(req: AuthenticatedRequest, id: string): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        categoryId: string | null;
        description: string;
        isDeleted: boolean;
        syncVersion: number;
        encryptedPayload: string | null;
        encryptionKeyVersion: number | null;
        sortOrder: number;
        quantity: import("@prisma/client/runtime/library").Decimal;
        expenseId: string;
        canonicalName: string | null;
        unitPrice: import("@prisma/client/runtime/library").Decimal;
        childId: string | null;
        totalPrice: import("@prisma/client/runtime/library").Decimal;
        lineDiscount: import("@prisma/client/runtime/library").Decimal;
    }[]>;
    createItem(req: AuthenticatedRequest, id: string, dto: CreateExpenseItemDto): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        categoryId: string | null;
        description: string;
        isDeleted: boolean;
        syncVersion: number;
        encryptedPayload: string | null;
        encryptionKeyVersion: number | null;
        sortOrder: number;
        quantity: import("@prisma/client/runtime/library").Decimal;
        expenseId: string;
        canonicalName: string | null;
        unitPrice: import("@prisma/client/runtime/library").Decimal;
        childId: string | null;
        totalPrice: import("@prisma/client/runtime/library").Decimal;
        lineDiscount: import("@prisma/client/runtime/library").Decimal;
    }>;
    updateItem(req: AuthenticatedRequest, id: string, itemId: string, dto: UpdateExpenseItemDto): Promise<{
        id: string;
        createdAt: Date;
        updatedAt: Date;
        categoryId: string | null;
        description: string;
        isDeleted: boolean;
        syncVersion: number;
        encryptedPayload: string | null;
        encryptionKeyVersion: number | null;
        sortOrder: number;
        quantity: import("@prisma/client/runtime/library").Decimal;
        expenseId: string;
        canonicalName: string | null;
        unitPrice: import("@prisma/client/runtime/library").Decimal;
        childId: string | null;
        totalPrice: import("@prisma/client/runtime/library").Decimal;
        lineDiscount: import("@prisma/client/runtime/library").Decimal;
    }>;
    removeItem(req: AuthenticatedRequest, id: string, itemId: string): Promise<{
        success: boolean;
    }>;
    getReceiptImage(req: AuthenticatedRequest, id: string): Promise<{
        imageBase64: string;
        mimeType: string;
    }>;
    saveReceiptImage(req: AuthenticatedRequest, id: string, dto: SaveReceiptImageDto): Promise<{
        success: boolean;
    }>;
    deleteReceiptImage(req: AuthenticatedRequest, id: string): Promise<{
        success: boolean;
    }>;
    getReceiptParts(req: AuthenticatedRequest, id: string, from?: string): Promise<{
        index: number;
        imageBase64: string;
        mimeType: string;
    }[]>;
    saveReceiptParts(req: AuthenticatedRequest, id: string, dto: SaveReceiptPartsDto): Promise<{
        success: boolean;
    }>;
    setSplits(req: AuthenticatedRequest, id: string, body: {
        splits: Array<{
            categoryId: string;
            amount: number;
            percentage: number;
            notes?: string;
        }>;
    }): Promise<any>;
    removeSplits(req: AuthenticatedRequest, id: string): Promise<{
        success: boolean;
    }>;
}
