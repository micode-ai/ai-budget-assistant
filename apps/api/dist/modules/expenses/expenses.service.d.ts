import { TransactionRevisionsService } from '../transaction-revisions/transaction-revisions.service';
import { PrismaService } from '../../database/prisma.service';
import { CreateExpenseDto, UpdateExpenseDto, ExpenseFiltersDto, CreateExpenseItemDto, UpdateExpenseItemDto } from './dto';
import { GamificationService } from '../gamification/gamification.service';
import { CacheService } from '../../common/cache/cache.service';
import { AnomalyService } from '../anomaly/anomaly.service';
import { MerchantRulesService } from '../merchant-rules/merchant-rules.service';
import { ReceiptSplitService } from '../receipt-split/receipt-split.service';
import { ExpenseCreatedHooksService } from './expense-created-hooks.service';
import type { ReceiptImagePart } from '@budget/shared-types';
export declare class ExpensesService {
    private readonly prisma;
    private readonly gamificationService;
    private readonly cacheService;
    private readonly anomalyService;
    private readonly merchantRules;
    private readonly receiptSplitService;
    private readonly createdHooks;
    private readonly revisions?;
    private readonly logger;
    constructor(prisma: PrismaService, gamificationService: GamificationService, cacheService: CacheService, anomalyService: AnomalyService, merchantRules: MerchantRulesService, receiptSplitService: ReceiptSplitService, createdHooks: ExpenseCreatedHooksService, revisions?: TransactionRevisionsService | undefined);
    private toExpenseResponse;
    private invalidateChatCache;
    private resolveCategoryId;
    private rebuildCategorySplits;
    create(accountId: string, userId: string, dto: CreateExpenseDto, options?: {
        createdByOAuthClientId?: string;
    }): Promise<{
        expense: any;
        isNew: boolean;
    }>;
    findAll(accountId: string, filters: ExpenseFiltersDto): Promise<{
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
    findOne(accountId: string, id: string): Promise<any>;
    update(accountId: string, id: string, dto: UpdateExpenseDto, editorUserId?: string): Promise<any>;
    remove(accountId: string, id: string): Promise<{
        success: boolean;
    }>;
    stopRecurring(accountId: string, id: string): Promise<{
        id: any;
        isRecurring: boolean;
    }>;
    getByClientId(accountId: string, clientId: string): Promise<{
        id: string;
        currencyCode: string;
        createdAt: Date;
        updatedAt: Date;
        amount: import("@prisma/client/runtime/library").Decimal;
        categoryId: string | null;
        source: string;
        userId: string;
        description: string | null;
        merchant: string | null;
        isDeleted: boolean;
        accountId: string;
        date: Date;
        clientId: string;
        discountAmount: import("@prisma/client/runtime/library").Decimal | null;
        depositAmount: import("@prisma/client/runtime/library").Decimal | null;
        notes: string | null;
        time: string | null;
        locationLat: import("@prisma/client/runtime/library").Decimal | null;
        locationLng: import("@prisma/client/runtime/library").Decimal | null;
        locationName: string | null;
        receiptUrl: string | null;
        isRecurring: boolean;
        recurringId: string | null;
        recurringPeriod: string | null;
        externalRef: string | null;
        importBatchId: string | null;
        isDebt: boolean;
        isDebtRepayment: boolean;
        debtContactName: string | null;
        debtDueDate: Date | null;
        relatedDebtIncomeId: string | null;
        isPlanned: boolean;
        isSplitReceivable: boolean;
        userSubscriptionId: string | null;
        syncVersion: number;
        encryptedPayload: string | null;
        encryptionKeyVersion: number | null;
        receiptImage: Buffer | null;
        receiptMimeType: string | null;
        receiptFingerprint: string | null;
        paidByUserId: string | null;
        createdByOAuthClientId: string | null;
        groupExpenseId: string | null;
        groupMemberId: string | null;
        groupShareAmount: import("@prisma/client/runtime/library").Decimal | null;
    } | null>;
    private resolveExpenseRow;
    getItems(accountId: string, expenseId: string): Promise<{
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
    createItem(accountId: string, expenseId: string, dto: CreateExpenseItemDto): Promise<{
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
    updateItem(accountId: string, expenseId: string, itemId: string, dto: UpdateExpenseItemDto): Promise<{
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
    removeItem(accountId: string, expenseId: string, itemId: string): Promise<{
        success: boolean;
    }>;
    getReceiptImage(accountId: string, expenseId: string): Promise<{
        imageBase64: string;
        mimeType: string;
    }>;
    saveReceiptImage(accountId: string, expenseId: string, imageBase64: string, mimeType?: string): Promise<{
        success: boolean;
    }>;
    deleteReceiptImage(accountId: string, expenseId: string): Promise<{
        success: boolean;
    }>;
    getReceiptParts(accountId: string, expenseId: string, from?: number): Promise<Array<{
        index: number;
        imageBase64: string;
        mimeType: string;
    }>>;
    saveReceiptParts(accountId: string, expenseId: string, parts: ReceiptImagePart[]): Promise<{
        success: boolean;
    }>;
    private writeReceiptParts;
    setSplits(accountId: string, expenseId: string, splits: Array<{
        categoryId: string;
        amount: number;
        percentage: number;
        notes?: string;
    }>): Promise<any>;
    removeSplits(accountId: string, expenseId: string): Promise<{
        success: boolean;
    }>;
}
